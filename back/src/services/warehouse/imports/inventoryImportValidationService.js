import { calculateConvertedQuantity } from '../../../shared/inventory/stockQuantity.js';
import { applyUnitPresentationMeasurements } from '../../../shared/inventory/wasteMeasurements.js';
import { randomUUID } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';
import { validateInventoryImportRow } from '../../../validators/forms/inventoryImportValidations.js';
import { UUID_V4_PATTERN } from '../../../shared/constants/inputValidation.js';
import { assertPieceQuantity } from '../../inventory/stockHelpers.js';
import { assertWasteMaterialReference, prepareWasteMeasurements } from '../wastes/wasteHelpers.js';
import { getMaterialMeasurementError } from '../materials/materialHelpers.js';
import { createMaterialDtoForRegister, createMaterialDtoForEdit } from '../../../dtos/materialDTO.js';
import { createWasteDtoForRegister, createWasteDtoForEdit } from '../../../dtos/wasteDTO.js';
import { loadInventoryImportContext, importKey, importCatalogValue, materialImportIdentity, wasteImportIdentity } from './inventoryImportContext.js';
import { isBlankStockCount, validateInventoryStockCountRows } from './inventoryStockCountValidationService.js';
import { ARTICLE_IMPORT_RESOURCE, INVENTORY_IMPORT_MODES as modes, INVENTORY_IMPORT_ROW_ACTIONS as actions } from '../../../shared/constants/inventoryImport.js';
import { inventoryImportColumnLabel } from './inventoryImportConfig.js';
import { errorMap } from '../../../messages/codeMessages.js';
import { isAppError } from '../../../errors/AppError.js';
import { validateArticleImportRows } from './articleImportService.js';

const snapshot = item => ({
    name: item.name, minStock: Number(item.minStock),
    maxUnitCost: item.maxUnitCost == null ? null : Number(item.maxUnitCost), isActive: item.isActive
});
const editable = (dto, name) => ({ name, minStock: dto.minStock ?? 0, maxUnitCost: dto.maxUnitCost, isActive: dto.isActive });
const offerSnapshot = item => ({ minStock: Number(item.minStock), maxUnitCost: item.maxUnitCost == null ? null : Number(item.maxUnitCost), isActive: item.isActive });
const offerEditable = dto => ({ minStock: dto.minStock, maxUnitCost: dto.maxUnitCost, isActive: dto.isActive });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const issue = (field, message, code = errorMap.inventoryImport.VALIDATION) => ({ field, message, code });
const summarize = rows => ({
    total: rows.length, creates: rows.filter(row => row.action === actions.CREATE).length,
    updates: rows.filter(row => row.action === actions.UPDATE).length,
    unchanged: rows.filter(row => row.action === actions.UNCHANGED).length,
    errors: rows.filter(row => row.action === actions.ERROR).length
});

export const validateInventoryImportRows = async ({ db, config, rows }) => {
    if (config.resource === ARTICLE_IMPORT_RESOURCE) {
        const articles = await validateArticleImportRows({ db, config, rows });
        return { ...articles, summary: summarize(articles.rows) };
    }
    const isWaste = config.resource === 'wastes';
    // Las columnas de consulta no se convierten en captura.
    const captureRows = config.mode === modes.CREATE ? rows.map(input => ({ ...input,
        values: Object.fromEntries(Object.entries(input.values).filter(([key]) => !config.readonlyFields.includes(key)))
    })) : rows;
    const isAdjustment = config.mode === modes.ADJUST;
    const context = await loadInventoryImportContext({
        db, config, rows: isAdjustment ? captureRows.filter(row => !isBlankStockCount(row)) : captureRows
    });
    if (isAdjustment) return validateInventoryStockCountRows({ config, rows: captureRows, context });
    const results = [];
    const targets = new Map();
    const shared = new Map();
    for (const input of captureRows) {
        const body = { ...input.values };
        let name = String(body.name ?? '');
        const errors = [];
        const warnings = [];
        const add = (field, message) => errors.push(issue(field, message));
        if (config.mode === modes.CREATE) {
            body.supplierCode = importCatalogValue(body.supplierCode);
            body.supplierId ||= context.supplierCodes.get(importKey(body.supplierCode))?.id ?? '';
            if (body.minStock === '') body.minStock = 0;
            body.isActive = true;
            if (config.resource !== 'wastes') {
                body.presentationId ||= context.presentationNames.get(importKey(body.presentationName))?.id ?? '';
                body.unitMeasureId ||= context.unitLabels.get(importKey(body.unitLabel))?.id ?? '';
            } else {
                body.operationId = randomUUID();
                body.materialId = importCatalogValue(body.materialId);
            }
        } else {
            if (!UUID_V4_PATTERN.test(String(body.id ?? ''))) add('id', 'El identificador del registro no es válido.');
            const fields = ['minStock', 'maxUnitCost', 'isActive'];
            if (!isWaste) fields.push('name');
            for (const field of fields) {
                if (body[field] === '' || body[field] == null) add(field, 'Conserva un valor válido en la columna de actualización.');
            }
        }
        if (typeof body.isActive === 'string') {
            const value = body.isActive.toUpperCase();
            if (['SI', 'SÍ', 'TRUE', '1'].includes(value)) body.isActive = true;
            else if (['NO', 'FALSE', '0'].includes(value)) body.isActive = false;
        }
        for (const field of ['base', 'height', 'coneWeightKg', 'totalWeightKg', 'referenceRollTotalWeightKg']) {
            if (body[field] === '' || body[field] == null) delete body[field];
        }
        const validated = await validateInventoryImportRow({ ...config, body });
        errors.push(...validated.errors);
        let dto;
        let before = null;
        let reference = null;
        let identity;
        const supplier = context.suppliers.get(body.supplierId);
        const target = config.resource === 'wastes' ? context.wastes.get(body.id)
            : context.offers.get(`${body.id}:${body.supplierId}`);
        if (config.mode === modes.CREATE && !supplier) add('supplierCode', 'El código del proveedor no existe.');
        if (config.mode === modes.CREATE && supplier?.isActive === false) add('supplierCode', 'El proveedor está inactivo.');
        if (config.mode === modes.UPDATE && (!target || (config.type && target.material.type !== config.type))) {
            add('id', 'El registro o proveedor no corresponde a este módulo.');
        }
        if (!errors.length) {
            dto = config.resource === 'wastes'
                ? config.mode === modes.CREATE ? createWasteDtoForRegister(validated.body) : createWasteDtoForEdit(validated.body)
                : config.mode === modes.CREATE ? createMaterialDtoForRegister(validated.body) : createMaterialDtoForEdit(validated.body);
            let domainField = 'minStock';
            try {
                if (config.mode === modes.UPDATE) {
                    if (target.version !== dto.expectedVersion
                        || (config.type && target.material.version !== dto.expectedMaterialVersion)) {
                        add('expectedVersion', 'El registro cambió desde que se descargó la plantilla.');
                    }
                    before = config.type ? offerSnapshot(target) : snapshot(target);
                    if (isWaste) name = target.name;
                    identity = config.type ? `${body.id}:${body.supplierId}` : body.id;
                    if (config.type) {
                        if (dto.name !== target.material.name) add('name', 'El nombre se modifica en Almacén → Artículos.');
                        assertPieceQuantity({ quantity: dto.minStock, item: target.material });
                    }
                } else if (config.resource === 'wastes') {
                    domainField = 'materialId';
                    const offer = context.offers.get(`${dto.materialId}:${dto.supplierId}`);
                    if (!offer) {
                        add('materialId', 'Selecciona un material activo del proveedor con unidad de m².');
                    } else {
                        assertWasteMaterialReference(offer);
                        name = offer.material.name;
                        domainField = dto.coneWeightKg == null ? 'base' : 'totalWeightKg';
                        const measurements = prepareWasteMeasurements({ wasteDto: dto, offer });
                        domainField = 'minStock';
                        assertPieceQuantity({ quantity: dto.minStock, item: offer.material });
                        domainField = 'initialQuantity';
                        assertPieceQuantity({ quantity: dto.initialQuantity, item: offer.material });
                        reference = { materialVersion: offer.material.version, supplierVersion: offer.version, ...measurements };
                        identity = wasteImportIdentity({ ...dto, ...measurements, name });
                    }
                } else {
                    const presentation = context.presentations.get(dto.presentationId);
                    const unit = context.units.get(dto.unitMeasureId);
                    dto = applyUnitPresentationMeasurements(dto, presentation);
                    const measureError = getMaterialMeasurementError({
                        material: dto, presentation, unit, type: config.type
                    });
                    if (measureError) add('height', measureError);
                    if (!presentation || !context.units.has(dto.unitMeasureId)) add('presentationName', 'Presentación o unidad inexistente, inactiva o ambigua.');
                    else {
                        assertPieceQuantity({ quantity: dto.minStock, item: { presentation } });
                        domainField = 'newStock';
                        assertPieceQuantity({ quantity: dto.newStock, item: { presentation } });
                        const materialIdentity = materialImportIdentity({ ...dto, type: config.type });
                        const existing = context.identities.get(materialIdentity);
                        if (existing && context.offers.has(`${existing.id}:${dto.supplierId}`)) add('name', 'Este artículo ya existe para el proveedor. Utiliza una plantilla de actualización.');
                        if (existing && existing.name !== dto.name) add('name', 'Conserva el nombre del material existente o modifícalo mediante una actualización.');
                        if (shared.has(materialIdentity) && shared.get(materialIdentity) !== dto.name) add('name', 'El mismo artículo debe conservar el mismo nombre entre proveedores.');
                        shared.set(materialIdentity, dto.name);
                        reference = { materialVersion: existing?.version ?? null, materialId: existing?.id ?? null };
                        identity = `${materialIdentity}:${dto.supplierId}`;
                        if (!context.initialStockReason) add('newStock', 'Falta configurar el motivo Stock inicial.');
                    }
                }
            } catch (error) {
                if (!isAppError(error)) throw error;
                errors.push(issue(domainField, error.message, error.code));
            }
            if (identity && targets.has(identity)) add('name', `El registro está repetido: coincide con la fila ${targets.get(identity)} del archivo.`);
            else if (identity) targets.set(identity, input.row);
            if (config.mode === modes.CREATE && dto.maxUnitCost === 0) warnings.push('Alta sin costo: no podrá usarse en salidas hasta configurar un costo mayor que cero en Almacén.');
        }
        const after = dto ? config.mode === modes.UPDATE && config.type ? offerEditable(dto) : editable(dto, isWaste ? name : dto.name) : null;
        if (config.mode === modes.CREATE && after && !errors.length) {
            const stock = isWaste ? dto.initialQuantity : dto.newStock;
            const dimensions = isWaste ? reference : dto;
            after.convertedQuantity = calculateConvertedQuantity({
                currentStock: stock, base: dimensions.base, height: dimensions.height
            });
        }
        const details = config.mode === modes.CREATE && dto ? {
            supplier: supplier?.tradeName ?? '', supplierCode: supplier?.code ?? '',
            ...(config.resource === 'wastes' ? { materialId: dto.materialId,
                sourceMaterial: context.offers.get(`${dto.materialId}:${dto.supplierId}`)?.material.name ?? '', ...reference,
                initialQuantity: dto.initialQuantity, coneWeightKg: dto.coneWeightKg ?? null,
                totalWeightKg: dto.totalWeightKg ?? null, referenceRollTotalWeightKg: dto.referenceRollTotalWeightKg ?? null }
                : { presentation: context.presentations.get(dto.presentationId)?.name ?? '',
                    unit: context.units.get(dto.unitMeasureId)?.symbol ?? '', base: dto.base, height: dto.height, initialQuantity: dto.newStock }),
            observations: dto.observations ?? ''
        } : config.mode === modes.UPDATE && target ? { supplier: target.supplier?.tradeName ?? '', supplierCode: target.supplier?.code ?? '' } : {};
        const action = errors.length ? actions.ERROR : config.mode === modes.CREATE ? actions.CREATE : same(before, after) ? actions.UNCHANGED : actions.UPDATE;
        results.push({ row: input.row, id: body.id ?? null, name, before, after, details,
            action, errors: errors.map(error => ({ ...error, column: inventoryImportColumnLabel(config, error.field) })),
            warnings, ...(dto && { dto }), reference });
        if (results.length % 5 === 0) await setImmediate();
    }
    // Consultas por identidad exacta y acotadas al archivo; nunca cargar todo un inventario por nombre.
    const candidates = isWaste && config.mode === modes.UPDATE ? [] : results.filter(row => row.dto && !row.errors.length);
    const probes = candidates.map(row => {
        if (isWaste) {
            const source = { ...row.dto, ...row.reference };
            return { supplierId: source.supplierId, name: row.name, base: source.base, height: source.height,
                coneWeightKg: source.coneWeightKg ?? null, totalWeightKg: source.totalWeightKg ?? null };
        }
        const source = config.mode === modes.CREATE ? row.dto : context.offers.get(`${row.id}:${row.dto.supplierId}`).material;
        return { name: { equals: row.dto.name, mode: 'insensitive' }, type: config.type,
            presentationId: source.presentationId, unitMeasureId: source.unitMeasureId, base: source.base ?? null, height: source.height ?? null };
    });
    if (probes.length) {
        const existing = config.resource === 'wastes'
            ? await db.waste.findMany({ where: { OR: probes }, take: candidates.length + 1 })
            : await db.material.findMany({ where: { OR: probes }, take: candidates.length + 1 });
        const identities = new Map(existing.map(item => [config.resource === 'wastes' ? wasteImportIdentity(item) : materialImportIdentity(item), item.id]));
        const proposed = new Map();
        for (let index = 0; index < candidates.length; index++) {
            const row = candidates[index];
            const probe = probes[index];
            const identity = config.resource === 'wastes' ? wasteImportIdentity(probe)
                : materialImportIdentity({ ...probe, name: row.dto.name });
            const existingId = identities.get(identity);
            const conflict = config.mode === modes.UPDATE ? existingId && existingId !== row.id
                : config.resource === 'wastes' && existingId;
            const previous = proposed.get(identity);
            if (conflict || (previous && config.mode === modes.UPDATE && previous !== row.id)) {
                const message = config.mode === modes.CREATE && config.resource === 'wastes'
                    ? 'Esta merma ya está registrada. Usa Actualizar datos para corregirla o Agregar stock para recibir otras unidades.'
                    : 'La identidad resultante corresponde a otro registro.';
                row.errors.push({ ...issue('name', message), column: inventoryImportColumnLabel(config, 'name') });
                row.action = actions.ERROR;
            }
            proposed.set(identity, row.id);
        }
    }
    return { context, rows: results, summary: summarize(results) };
};
