import { toNumber } from '../../../utils/formattersUtils.js';
import { CatalogFilterInvalid, CatalogValidationError } from '../../../errors/admin/catalogError.js';
import { PUBLIC_CATALOGS } from '../../../shared/constants/catalogs.js';
import { AppError } from '../../../errors/AppError.js';
import { UUID_V4_PATTERN } from '../../../shared/constants/inputValidation.js';
import {
    MaterialAlreadyExists,
    MaterialCatalogDeleteConflict,
    MaterialCreateDatabaseError,
    MaterialIdentityLinkedConflict,
    MaterialReclassificationPendingConflict,
    MaterialNotFound,
    MaterialUpdateDatabaseError
} from '../../../errors/warehouse/materialError.js';
import { PRISMA_ERROR_CODES } from '../../../constants/prisma.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { getDb } from '../../../repository/baseRepository.js';
import { assertRecordVersion, updateVersionedRecord } from '../../../repository/versionRepository.js';
import { preserveMaterialSpecifications } from '../../../repository/warehouse/materialDocumentRepository.js';
import { lockMaterialIdentity } from '../../../repository/warehouse/stockLockRepository.js';
import { FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { materialCatalogValidation } from '../../../shared/validation/validators.js';
import { createMaterialSpecification, MATERIAL_SPECIFICATION_SELECT } from './materialDocumentSnapshot.js';
import {
    buildMaterialData,
    DEFAULT_MATERIAL_SNAPSHOT_SELECT,
    findMaterialByIdentity,
    prepareMaterialData,
    throwMaterialWriteError
} from './materialHelpers.js';
import { findMaterialsWithUsage } from './supplierMaterialService.js';
import { currentInventorySku, inventorySkuLookupSelect, inventorySkuSelect } from './inventorySkuService.js';
import { barcodeTextMatch, materialBarcodeMatch } from './materialBarcodeFilters.js';

const MATERIAL_CATALOG_SELECT = Object.freeze({
    ...DEFAULT_MATERIAL_SNAPSHOT_SELECT,
    internalSku: true,
    sku: true,
    version: true,
    presentationId: true,
    _count: { select: { supplierMaterials: true } },
    unitMeasureId: true,
    unitMeasure: { select: { name: true, symbol: true } }
});

const materialFilterWhere = ({ type, presentationId, unitMeasureId }) => {
    const validId = value => value === undefined || (typeof value === 'string' && UUID_V4_PATTERN.test(value));
    if ((type !== undefined && !Object.values(MATERIAL_TYPES).includes(type))
        || !validId(presentationId) || !validId(unitMeasureId)) {
        throw new CatalogFilterInvalid();
    }
    return {
        ...(type && { type }),
        ...(presentationId && { presentationId }),
        ...(unitMeasureId && { unitMeasureId })
    };
};

export const findMaterialCatalogEntries = async ({
    skip = 0, take = 10, search = '', type = null, filters = {}, includeSupplierCount = true,
    barcode, barcodePrefix, supplierId, canReadCodes = true
} = {}) => {
    const totalWhere = type ? { type } : {};
    const nameMatch = search ? { name: { contains: search, mode: 'insensitive' } } : null;
    const where = {
        ...materialFilterWhere(filters),
        ...totalWhere,
        ...((!barcode || !barcodePrefix) && nameMatch)
    };
    const db = getDb();
    let barcodeSelect;
    if (barcode) {
        const supplier = await db.supplier.findFirst({ where: { id: supplierId, isActive: true }, select: { id: true } });
        if (!supplier) return { data: [], recordsTotal: 0, recordsFiltered: 0 };

        const codes = { supplierId, code: barcodeTextMatch(barcode, barcodePrefix) };
        const { article, offer, usesExternal } = materialBarcodeMatch(barcode, { prefix: barcodePrefix });
        where.OR = [
            ...article,
            ...offer.map(match => ({ supplierMaterials: { some: { supplierId, ...match } } })),
            ...(usesExternal ? [{ supplierBarcodes: { some: codes } }] : []),
            ...(barcodePrefix && nameMatch ? [nameMatch] : [])
        ];
        barcodeSelect = {
            supplierMaterials: { where: { supplierId }, select: { ...inventorySkuLookupSelect(barcode, barcodePrefix), sku: true } },
            ...(usesExternal && {
                supplierBarcodes: { where: codes, orderBy: { code: 'asc' }, take: 1, select: { code: true } }
            })
        };
        where.supplierMaterials = { none: { supplierId, isActive: false } };
    }
    const page = await findPage({
        model: db.material,
        totalWhere: barcode ? where : totalWhere,
        query: {
            skip, take,
            where,
            select: {
                ...MATERIAL_CATALOG_SELECT,
                ...(!includeSupplierCount && { _count: false }),
                ...(canReadCodes ? inventorySkuLookupSelect(barcode, barcodePrefix) : { internalSku: false, sku: false }),
                ...barcodeSelect
            },
            orderBy: [{ name: 'asc' }, { id: 'asc' }]
        }
    });
    if (!includeSupplierCount) return page;

    // Un proveedor vinculado ya protege la identidad. Sólo consultamos historial para los demás.
    const withoutOffers = new Map();
    for (const article of page.data) {
        if (article._count.supplierMaterials === 0) withoutOffers.set(article.id, article);
    }
    if (withoutOffers.size) {
        const used = await findMaterialsWithUsage([...withoutOffers.keys()]);
        for (const { id } of used) withoutOffers.get(id).hasHistory = true;
    }
    return page;
};

const BARCODE_DIRECTORY_LIMIT = 2500;
const BARCODE_ARTICLE_SELECT = {
    ...DEFAULT_MATERIAL_SNAPSHOT_SELECT,
    unitMeasure: { select: { symbol: true } }
};

export const findMaterialBarcodeDirectory = async ({ scope = 'offers', type, search = '', supplier = '', sku = '', articleId }) => {
    if (!['articles', 'offers'].includes(scope)
        || typeof search !== 'string' || search.length > 200
        || typeof supplier !== 'string' || supplier.length > 100
        || typeof sku !== 'string' || sku.length > 32
        || (articleId !== undefined && (typeof articleId !== 'string' || !UUID_V4_PATTERN.test(articleId)))
        || (scope === 'articles' && supplier.trim())) throw new CatalogFilterInvalid();

    const where = {
        ...materialFilterWhere({ type }),
        ...(articleId && { id: articleId }),
        ...(search.trim() && { name: { contains: search.trim(), mode: 'insensitive' } })
    };
    const db = getDb();
    const take = BARCODE_DIRECTORY_LIMIT + 1;
    const skuMatch = sku.trim() ? materialBarcodeMatch(sku.trim(), { prefix: true, internalOnly: true }) : null;
    const findArticles = articleWhere => db.material.findMany({
        where: { ...articleWhere, ...(skuMatch && { OR: skuMatch.article }) }, take,
        select: { ...BARCODE_ARTICLE_SELECT, ...inventorySkuSelect },
        orderBy: [{ name: 'asc' }, { internalSku: 'asc' }]
    });
    const findMaterialOffers = () => db.supplierMaterial.findMany({
        where: {
            isActive: true,
            ...(skuMatch && { OR: skuMatch.offer }),
            material: { ...where, type: MATERIAL_TYPES.MATERIAL },
            supplier: {
                isActive: true,
                ...(supplier.trim() && { tradeName: { contains: supplier.trim(), mode: 'insensitive' } })
            }
        },
        take,
        select: {
            id: true,
            ...inventorySkuSelect,
            material: { select: BARCODE_ARTICLE_SELECT },
            supplier: { select: { tradeName: true } }
        },
        orderBy: [{ material: { name: 'asc' } }, { supplier: { tradeName: 'asc' } }, { internalSku: 'asc' }]
    });
    const rows = scope === 'articles'
        ? await findArticles(where)
        : (await Promise.all([
            type === MATERIAL_TYPES.CONSUMABLE ? [] : findMaterialOffers(),
            type === MATERIAL_TYPES.MATERIAL ? [] : findArticles({ ...where, type: MATERIAL_TYPES.CONSUMABLE })
        ])).flat();

    if (rows.length > BARCODE_DIRECTORY_LIMIT) {
        throw new AppError('El directorio supera 2.500 registros. Filtra por tipo, artículo, proveedor o SKU.', 'BARCODE_DIRECTORY_LIMIT', 400);
    }

    return { data: rows.map(row => {
        const { name, type, presentation, unitMeasure, base, height } = row.material ?? row;
        return {
            id: row.id, generatedSku: row.internalSku, sku: currentInventorySku(row),
            name, type, presentation: presentation.name,
            unitSymbol: unitMeasure.symbol, base, height, supplier: row.supplier?.tradeName ?? null
        };
    }) };
};

export const createMaterialCatalogEntry = async data => {
    try {
        return await getDb().$transaction(async tx => {
            const { rest, relations } = await prepareMaterialData({ tx, materialDto: data, requireSupplier: false });
            if (await findMaterialByIdentity({ tx, rest, relations })) throw new MaterialAlreadyExists();
            return tx.material.create({ data: buildMaterialData({ rest, relations }), select: MATERIAL_CATALOG_SELECT });
        });
    } catch (err) { throwMaterialWriteError({ err, fallbackError: new MaterialCreateDatabaseError() }); }
};

export const materialCatalogSpecificationChanged = (current, input) =>
    ['presentationId', 'unitMeasureId', 'base', 'height'].some(field =>
        input[field] !== undefined && String(input[field] ?? '') !== String(current[field] ?? ''));

export const materialCatalogIdentityChanged = (current, input) =>
    (input.type !== undefined && input.type !== current.type)
    || materialCatalogSpecificationChanged(current, input);

export const findMaterialsWithPendingOperations = async ({ tx, materialIds }) => {
    if (!materialIds.length) return new Set();

    const [issues, adjustments] = await Promise.all([
        tx.goodsIssueDetail.groupBy({
            by: ['materialId'],
            where: {
                materialId: { in: materialIds }, isSupplied: false,
                fulfillmentStatus: { name: { in: [FULFILLMENT_STATUS_NAMES.PENDING, FULFILLMENT_STATUS_NAMES.PARTIAL] } },
                goodsIssue: { status: { name: GOODS_ISSUE_STATUS_NAMES.APPROVED } }
            }
        }),
        tx.stockAdjustmentDetail.groupBy({
            by: ['materialId'],
            where: { materialId: { in: materialIds }, stockAdjustment: { status: 'PENDING' } }
        })
    ]);
    return new Set([...issues, ...adjustments].map(row => row.materialId));
};

export const updateMaterialCatalogEntry = async (id, input, { tx, context } = {}) => {
    try {
        const update = async db => {
            // Serializa la edición con los INSERT de relaciones que comprueban esta FK.
            await lockMaterialIdentity({ tx: db, id, forEditing: true });
            const current = await db.material.findUnique({
                where: { id },
                select: { ...MATERIAL_CATALOG_SELECT, ...MATERIAL_SPECIFICATION_SELECT }
            });
            if (!current) throw new MaterialNotFound();
            assertRecordVersion(current, input.expectedVersion);
            const identityChanged = materialCatalogIdentityChanged(current, input);
            let data = { name: input.name };
            let identity = { rest: { ...current, name: input.name }, relations: current };
            if (identityChanged) {
                if (current._count.supplierMaterials > 0 && materialCatalogSpecificationChanged(current, input)) {
                    throw new MaterialIdentityLinkedConflict();
                }
                if (input.type !== undefined && input.type !== current.type) {
                    const pending = await findMaterialsWithPendingOperations({ tx: db, materialIds: [id] });
                    if (pending.has(id)) throw new MaterialReclassificationPendingConflict();
                }
                const capture = { ...current, base: toNumber(current.base),
                    height: toNumber(current.height), ...input };
                if (Object.entries(materialCatalogValidation).some(([field, rule]) => rule(capture[field], capture))) {
                    throw new CatalogValidationError(PUBLIC_CATALOGS.materials.label);
                }
                const { rest, relations } = await prepareMaterialData({ tx: db, context, requireSupplier: false,
                    materialDto: Object.fromEntries(Object.keys(materialCatalogValidation).map(field => [field, capture[field]])) });
                identity = { rest, relations };
                data = buildMaterialData({ rest, relations });
            }
            if ((identityChanged || input.name !== current.name) &&
                await findMaterialByIdentity({ tx: db, ...identity, excludeId: id })) {
                throw new MaterialAlreadyExists();
            }
            if (identityChanged) {
                await preserveMaterialSpecifications({
                    tx: db, materialId: id, type: current.type, specification: createMaterialSpecification(current)
                });
            }
            return updateVersionedRecord({ model: db.material, where: { id }, expectedVersion: input.expectedVersion,
                data, select: MATERIAL_CATALOG_SELECT });
        };
        return await (tx ? update(tx) : getDb().$transaction(update));
    } catch (err) { throwMaterialWriteError({ err, fallbackError: new MaterialUpdateDatabaseError() }); }
};

export const findMaterialCatalog = ({ skip = 0, take = 10, search = '', type = MATERIAL_TYPES.MATERIAL, barcode, barcodePrefix, supplierId, canReadCodes }) =>
    findMaterialCatalogEntries({ skip, take, search, type, barcode, barcodePrefix, supplierId, canReadCodes, includeSupplierCount: false });

export const deleteMaterialCatalogEntry = async id => {
    try {
        // PostgreSQL comprueba los vínculos y elimina el registro en la misma operación.
        return await getDb().material.delete({ where: { id }, select: { id: true } });
    } catch (error) {
        if (error.code === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) throw new MaterialNotFound();
        if (error.code === PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT) throw new MaterialCatalogDeleteConflict();
        throw error;
    }
};
