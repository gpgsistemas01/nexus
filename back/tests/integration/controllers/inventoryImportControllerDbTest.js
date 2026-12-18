import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import ExcelJS from 'exceljs';
import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';
import { createInventoryImportFixture, inventoryWorkbook, writeInventoryWorkbook } from '../../helpers/inventoryImportFixture.js';
import { withPiecePresentation } from '../../helpers/withPiecePresentation.js';
import { readExcelReport } from '../../helpers/readExcelReport.js';
import { getImportConfig } from '../../../src/services/warehouse/imports/inventoryImportConfig.js';
import { PERMISSIONS } from '../../../src/shared/constants/permissions.js';
import { ARTICLE_IMPORT_RESOURCE, INVENTORY_IMPORT_LIMITS } from '../../../src/shared/constants/inventoryImport.js';
import { INVENTORY_STOCK_COUNT_SEAL_CELL } from '../../../src/constants/inventoryImport.js';
import { updateSupplierMaterialStocks } from '../../../src/repository/warehouse/stockUpdateRepository.js';

let prisma, app, fixture, cookie, deniedCookie, previousSecret;
const extraUnitIds = [];
const adjustmentCapture = async () => ({
    reasonId: (await prisma.stockAdjustmentReason.findUniqueOrThrow({ where: { name: 'Stock inicial' } })).id,
    observations: 'Conteo físico actual verificado'
});
const preview = async (rows, resource = 'materials', mode = 'create', adjustment) => {
    const buffer = await inventoryWorkbook({
        resource, mode, rows, adjustment: mode === 'adjust' ? adjustment ?? await adjustmentCapture() : undefined
    });
    const response = await request(app).post(`/${resource}/preview`).query({ mode }).set('Cookie', cookie)
        .attach('file', buffer, 'inventario.xlsx').expect(200);
    return response.body.batch;
};
const confirm = (batch, operationId = randomUUID()) => request(app).post(`/${batch.id}/confirm`).set('Cookie', cookie)
    .send({ expectedVersion: batch.version, operationId });
const savedOffer = name => prisma.supplierMaterial.findFirst({ where: { material: { name } }, include: { material: true } });
const seedOffer = async name => {
    const material = await prisma.material.create({ data: { name: fixture.row(name).name,
        presentationId: fixture.presentation.id, unitMeasureId: fixture.unit.id, base: 2, height: 3 } });
    return prisma.supplierMaterial.create({ data: { materialId: material.id, supplierId: fixture.suppliers[0].id,
        minStock: 1, maxUnitCost: 10, currentStock: 2, convertedQuantity: 12 }, include: { material: true } });
};
const updateRow = offer => ({ id: offer.materialId, supplierId: offer.supplierId,
    expectedVersion: offer.version, expectedMaterialVersion: offer.material.version,
    name: offer.material.name, minStock: Number(offer.minStock), maxUnitCost: Number(offer.maxUnitCost), isActive: 'SI' });

const newRow = async (resource, name) => {
    if (resource !== 'wastes') return fixture.row(name);
    const source = await seedOffer(`Fuente ${name}`);
    return { name: source.material.name, supplierCode: fixture.suppliers[0].code, materialId: source.materialId,
        base: 1.5, height: 2, minStock: 1, maxUnitCost: 10, isActive: 'SI', initialQuantity: 3 };
};

const inventorySnapshot = async () => {
    const supplierIds = fixture.suppliers.map(item => item.id);
    return JSON.parse(JSON.stringify(await prisma.$transaction([
        prisma.material.count({ where: { supplierMaterials: { some: { supplierId: { in: supplierIds } } } } }),
        prisma.supplierMaterial.findMany({ where: { supplierId: { in: supplierIds } }, orderBy: { id: 'asc' } }),
        prisma.waste.findMany({ where: { supplierId: { in: supplierIds } }, orderBy: { id: 'asc' } }),
        prisma.stockAdjustment.count({ where: { createdById: fixture.user.id } }),
        prisma.movementDetail.count({ where: { supplierId: { in: supplierIds } } }),
        prisma.wasteStockEntry.count({ where: { createdById: fixture.user.id } }),
        prisma.wasteMovementDetail.count({ where: { waste: { supplierId: { in: supplierIds } } } }),
        prisma.inventoryImport.count({ where: { userId: fixture.user.id, status: 'COMPLETED' } }),
        prisma.referenceNumberCounter.findMany({ orderBy: [{ prefix: 'asc' }, { year: 'asc' }] })
    ])));
};

describe('importación XLSX: permisos, estados y persistencia atómica', () => {
    const countRow = (offer, newStock) => ({ id: offer.materialId, supplierId: offer.supplierId,
        expectedVersion: offer.version, expectedMaterialVersion: offer.material.version, newStock });
    beforeAll(async () => {
        previousSecret = process.env.JWT_SECRET_ACCESS;
        process.env.JWT_SECRET_ACCESS = randomUUID();
        prisma = (await import('../../../src/lib/prisma.js')).prisma;
        fixture = await createInventoryImportFixture(prisma);
        const router = (await import('../../../src/routes/api/warehouse/inventoryImportApiRoute.js')).default;
        app = createControllerTestApp({ registerRoutes: routerApp => routerApp.use(cookieParser(), router) });
        cookie = `accessToken=${jwt.sign({ id: fixture.user.id }, process.env.JWT_SECRET_ACCESS)}`;
        deniedCookie = `accessToken=${jwt.sign({ id: fixture.denied.id }, process.env.JWT_SECRET_ACCESS)}`;
    });
    afterAll(async () => {
        await fixture?.cleanup();
        if (prisma) await prisma.unitMeasure.deleteMany({ where: { id: { in: extraUnitIds } } });
        if (previousSecret === undefined) delete process.env.JWT_SECRET_ACCESS;
        else process.env.JWT_SECRET_ACCESS = previousSecret;
    });

    it('importa y edita artículos desde sus plantillas sin crear una oferta ni un movimiento', async () => {
        const resource = ARTICLE_IMPORT_RESOURCE;
        const name = fixture.row('Catálogo desde Excel').name;
        const requestTemplate = (mode, search) => request(app).get(`/${resource}/template`)
            .query({ mode, search }).set('Cookie', cookie).buffer(true).parse((res, done) => {
                const chunks = [];
                res.on('data', chunk => chunks.push(chunk));
                res.on('end', () => done(null, Buffer.concat(chunks)));
            });
        await request(app).get(`/${resource}/template`).set('Cookie', deniedCookie).expect(403);
        await requestTemplate('adjust').expect(400);

        const template = await requestTemplate('create').expect(200);
        const { workbook, sheet: data } = await readExcelReport(template.body, 'Datos');
        expect(data.getRow(1).values.slice(1)).toEqual(['Nombre', 'Tipo', 'Presentación', 'Unidad', 'Base (m)', 'Altura (m)']);
        const row = fixture.row('Catálogo desde Excel');
        data.getRow(2).values = [name, 'Consumible', row.presentationName, row.unitLabel, 2, 3];
        const batch = (await request(app).post(`/${resource}/preview`).set('Cookie', cookie)
            .attach('file', await writeInventoryWorkbook(workbook), 'articulos.xlsx').expect(200)).body.batch;
        expect(batch.preview.summary).toMatchObject({ creates: 1, errors: 0 });
        expect(await prisma.material.count({ where: { name } })).toBe(0);
        const operationId = randomUUID();
        const applied = (await confirm(batch, operationId).expect(200)).body.batch;
        const id = applied.result.rows[0].id;
        await confirm(batch, operationId).expect(200);
        const article = await prisma.material.findUniqueOrThrow({ where: { id } });
        expect(article).toMatchObject({ name, type: 'CONSUMABLE', version: 0 });
        expect(await prisma.supplierMaterial.count({ where: { materialId: id } })).toBe(0);
        expect(await prisma.movementDetail.count({ where: { materialId: id } })).toBe(0);

        const exported = await requestTemplate('update', name).expect(200);
        const { workbook: editBook, sheet: editSheet } = await readExcelReport(exported.body, 'Datos');
        expect(editSheet.getRow(2).values.slice(1)).toEqual([name, 'Consumible', row.presentationName, row.unitLabel, 2, 3, id, 0]);
        editSheet.getCell('B2').value = 'Material';
        editSheet.getCell('F2').value = 4;
        const edit = (await request(app).post(`/${resource}/preview?mode=update`).set('Cookie', cookie)
            .attach('file', await writeInventoryWorkbook(editBook), 'articulos-edicion.xlsx').expect(200)).body.batch;
        expect(edit.preview.summary).toMatchObject({ updates: 1, errors: 0 });
        await confirm(edit).expect(200);
        const saved = await prisma.material.findUniqueOrThrow({ where: { id } });
        expect(saved).toMatchObject({ type: 'MATERIAL', version: 1 });
        expect(Number(saved.height)).toBe(4);
        const duplicate = await preview([{ ...row, type: 'Material', base: 2, height: 4 }], resource);
        expect(duplicate.preview.summary.errors).toBe(1);
        await confirm(duplicate).expect(400);
    });

    it('protege los artículos vinculados y rechaza todo el lote cuando una versión cambia', async () => {
        const resource = ARTICLE_IMPORT_RESOURCE;
        const [first, second] = await Promise.all(['Artículo vinculado', 'Artículo con versión'].map(seedOffer));
        const edit = offer => ({ ...fixture.row(''), id: offer.materialId, expectedVersion: offer.material.version,
            name: offer.material.name, type: 'Material', base: 2, height: 3 });
        const forbidden = await preview([{ ...edit(first), height: 4 }], resource, 'update');
        expect(forbidden.preview.rows[0].errors[0].code).toBe('MATERIAL_IDENTITY_LINKED');
        await confirm(forbidden).expect(400);
        const batch = await preview([first, second].map(offer => ({
            ...edit(offer), name: `${offer.material.name} corregido`
        })), resource, 'update');
        expect(batch.preview.summary.updates).toBe(2);
        await prisma.material.update({ where: { id: second.materialId }, data: { name: `${second.material.name} externo` } });
        await confirm(batch).expect(409);
        expect(await prisma.material.findUniqueOrThrow({ where: { id: first.materialId } })).toEqual(first.material);
        const rename = await preview([{ ...edit(first), name: `${first.material.name} corregido` }], resource, 'update');
        await confirm(rename).expect(200);
        const saved = await prisma.supplierMaterial.findUniqueOrThrow({ where: { id: first.id }, include: { material: true } });
        expect(saved.material.name).toBe(`${first.material.name} corregido`);
        expect(Number(saved.currentStock)).toBe(Number(first.currentStock));
    });

    it('aplica un folio con los saldos distintos y conserva el recibo al reintentar', async () => {
        const offers = await Promise.all(['Conteo cero', 'Conteo mayor', 'Conteo igual', 'Sin contar'].map(seedOffer));
        offers[2] = await prisma.supplierMaterial.update({ where: { id: offers[2].id },
            data: { convertedQuantity: 11 }, include: { material: true } });
        const capture = await adjustmentCapture();
        const rows = offers.map((offer, index) => countRow(offer, [0, 5, 2, ''][index]));
        rows[3].name = offers[3].material.name;
        rows.push(countRow(offers[0], '   '));
        const batch = await preview(rows, 'materials', 'adjust', capture);
        expect(batch.preview.summary).toMatchObject({ total: 5, updates: 2, unchanged: 1, skipped: 2, errors: 0 });
        expect(batch.preview.rows[0]).toMatchObject({ before: { currentStock: 2 }, after: { currentStock: 0 }, details: { difference: -2 } });
        expect(batch.preview.rows[2]).toMatchObject({ action: 'unchanged', after: { currentStock: 2, convertedQuantity: 11 } });
        expect(batch.preview.rows[3]).toMatchObject({ row: 5, name: offers[3].material.name, action: 'skipped', before: null, after: null });
        expect(await prisma.stockAdjustment.count({ where: { inventoryImportId: batch.id } })).toBe(0);
        offers[3] = await prisma.supplierMaterial.update({ where: { id: offers[3].id },
            data: { currentStock: 3, convertedQuantity: 18 }, include: { material: true } });
        const operationId = randomUUID();
        const applied = await confirm(batch, operationId).expect(200);
        const { adjustment, rows: resultRows, summary } = applied.body.batch.result;
        expect(summary).toEqual(batch.preview.summary);
        expect(resultRows[3]).toMatchObject(batch.preview.rows[3]);
        expect(adjustment.referenceNumber).toMatch(/^AJU-/);
        expect(resultRows.map(row => row.details.adjustmentReference)).toEqual([
            adjustment.referenceNumber, adjustment.referenceNumber, undefined, undefined, undefined
        ]);
        const snapshot = await inventorySnapshot();
        const retried = await confirm(batch, operationId).expect(200);
        expect(retried.body.batch).toEqual(applied.body.batch);
        expect(await inventorySnapshot()).toEqual(snapshot);
        for (const [index, offer] of offers.entries()) {
            const saved = await prisma.supplierMaterial.findUnique({ where: { id: offer.id }, include: { material: true } });
            expect(Number(saved.currentStock)).toBe([0, 5, 2, 3][index]);
            expect(Number(saved.convertedQuantity)).toBe([0, 30, 11, 18][index]);
            expect(Number(saved.maxUnitCost)).toBe(10);
            expect(saved.material).toEqual(offer.material);
            expect(saved.version).toBe(offer.version + (index < 2 ? 1 : 0));
        }
        const document = await prisma.stockAdjustment.findUniqueOrThrow({ where: { inventoryImportId: batch.id },
            include: { details: true, movement: { include: { details: true } } } });
        expect(document).toMatchObject({ ...adjustment, ...capture, type: 'MIXED', status: 'APPLIED' });
        expect(document.details).toHaveLength(2);
        expect(document.movement.details).toHaveLength(2);
        for (const [index, row] of rows.slice(0, 2).entries()) {
            const detail = document.details.find(item => item.materialId === row.id);
            expect(detail).toMatchObject(capture);
            expect(Number(detail.difference)).toBe([-2, 3][index]);
            expect(document.movement.details.find(item => item.stockAdjustmentDetailId === detail.id)?.quantity)
                .toEqual(detail.difference);
        }
        expect(await prisma.inventoryImport.findUniqueOrThrow({ where: { id: batch.id } })).toMatchObject({
            status: 'COMPLETED', payload: null, preview: null, result: { adjustment }
        });
    });

    it.each([[2, 1, 0], ['', 0, 1]])('confirma un archivo sin cambios (captura %j) sin consumir folio', async (count, unchanged, skipped) => {
        const offer = await seedOffer(skipped ? 'Todo en blanco' : 'Todo igual');
        const batch = await preview([countRow(offer, count)], 'materials', 'adjust', {});
        const counters = await prisma.referenceNumberCounter.findMany({ where: { prefix: 'AJU' }, orderBy: { year: 'asc' } });
        const result = (await confirm(batch).expect(200)).body.batch.result;
        expect(result.summary).toMatchObject({ updates: 0, unchanged, skipped, errors: 0 });
        expect(result).not.toHaveProperty('adjustment');
        expect(result.rows[0].details).not.toHaveProperty('adjustmentReference');
        expect(await prisma.supplierMaterial.findUnique({ where: { id: offer.id }, include: { material: true } })).toEqual(offer);
        expect(await prisma.stockAdjustment.count({ where: { inventoryImportId: batch.id } })).toBe(0);
        expect(await prisma.movementDetail.count({ where: { materialId: offer.materialId } })).toBe(0);
        expect(await prisma.referenceNumberCounter.findMany({ where: { prefix: 'AJU' }, orderBy: { year: 'asc' } })).toEqual(counters);
    });

    it('persiste la conversión de consulta a dos decimales y descuenta la pieza sin residuo', async () => {
        const seeded = await seedOffer('Conversión de una pieza');
        const offer = await prisma.supplierMaterial.update({
            where: { id: seeded.id },
            data: { convertedQuantity: 0.0288, material: { update: { base: 0.12, height: 0.12 } } },
            include: { material: true }
        });
        expect(Number(offer.convertedQuantityRounded)).toBe(0.03);
        const batch = await preview([countRow(offer, 1)], 'materials', 'adjust');
        expect(batch.preview.rows[0]).toMatchObject({
            before: { convertedQuantity: 0.03 }, after: { convertedQuantity: 0.01 }
        });
        const completed = await confirm(batch).expect(200);
        expect(completed.body.batch.result.rows[0].after.convertedQuantity).toBe(0.01);
        const stored = await prisma.supplierMaterial.findUniqueOrThrow({ where: { id: offer.id } });
        expect(Number(stored.convertedQuantity)).toBe(0.0144);
        expect(Number(stored.convertedQuantityRounded)).toBe(0.01);
        expect(await prisma.$queryRaw`SELECT scale("convertedQuantityRounded") AS scale
            FROM "SupplierMaterial" WHERE "id" = ${offer.id}::uuid`).toEqual([{ scale: 2 }]);

        await updateSupplierMaterialStocks({ tx: prisma, changes: [{
            materialId: offer.materialId, supplierId: offer.supplierId,
            quantityChange: -1, convertedQuantityChange: -0.0144
        }] });
        const empty = await prisma.supplierMaterial.findUniqueOrThrow({ where: { id: offer.id } });
        expect(Number(empty.currentStock)).toBe(0);
        expect(Number(empty.convertedQuantity)).toBe(0);
        expect(Number(empty.convertedQuantityRounded)).toBe(0);
    });

    it('rechaza la confirmación de un borrador anterior con observaciones distintas por partida', async () => {
        const offers = await Promise.all(['Borrador anterior A', 'Borrador anterior B'].map(seedOffer));
        const batch = await preview(offers.map(offer => countRow(offer, 4)), 'materials', 'adjust');
        const original = await prisma.inventoryImport.findUniqueOrThrow({ where: { id: batch.id } });
        const payload = original.payload.map((row, index) => index === 0 ? row : {
            ...row, dto: { ...row.dto, observations: 'Otra justificación de ajuste' }
        });
        const olderDraft = await prisma.inventoryImport.update({ where: { id: batch.id }, data: { payload } });
        const before = await inventorySnapshot();
        await confirm(olderDraft).expect(409);
        expect(await inventorySnapshot()).toEqual(before);
    });

    it.each(['materials', 'consumables', 'wastes'])('rechaza una operación no admitida para %s antes de analizar el archivo', async resource => {
        const before = await inventorySnapshot();
        const drafts = await prisma.inventoryImport.count({ where: { userId: fixture.user.id } });
        await request(app).get(`/${resource}/template`).query({ mode: 'mixed' }).set('Cookie', cookie)
            .expect(400).expect(({ body }) => expect(body.code).toBe('INVENTORY_IMPORT_FILE'));
        await request(app).post(`/${resource}/preview`).query({ mode: 'mixed' }).set('Cookie', cookie)
            .send('ni siquiera es XLSX').expect(400).expect(({ body }) => expect(body.code).toBe('INVENTORY_IMPORT_FILE'));
        expect(await inventorySnapshot()).toEqual(before);
        expect(await prisma.inventoryImport.count({ where: { userId: fixture.user.id } })).toBe(drafts);
    });

    it('la operación del archivo debe coincidir con la selección; ninguna combinación cruzada crea borradores ni escrituras', async () => {
        const before = await inventorySnapshot();
        const drafts = await prisma.inventoryImport.count({ where: { userId: fixture.user.id } });
        for (const source of ['create', 'update', 'adjust']) {
            const buffer = await inventoryWorkbook({ mode: source, rows: [fixture.row('Operación cruzada')] });
            for (const selected of ['create', 'update', 'adjust'].filter(mode => mode !== source)) {
                await request(app).post('/materials/preview').query({ mode: selected }).set('Cookie', cookie)
                    .attach('file', buffer, 'inventario.xlsx').expect(400)
                    .expect(({ body }) => expect(body.code).toBe('INVENTORY_IMPORT_FILE'));
            }
        }
        expect(await inventorySnapshot()).toEqual(before);
        expect(await prisma.inventoryImport.count({ where: { userId: fixture.user.id } })).toBe(drafts);
    });

    it('usa la misma estructura de consulta al editar y contar merma en archivos separados con IDs originales', async () => {
        const row = await newRow('wastes', 'Plantilla de merma');
        const created = await confirm(await preview([row], 'wastes')).expect(200);
        const id = created.body.batch.result.rows[0].id;
        const original = await prisma.waste.findUnique({ where: { id } });
        const reason = await prisma.stockAdjustmentReason.findUnique({ where: { name: 'Stock inicial' } });
        for (const mode of ['update', 'adjust']) {
            const response = await request(app).get('/wastes/template').query({ mode, supplierId: fixture.suppliers[0].id, search: row.name }).set('Cookie', cookie)
                .buffer(true).parse((res, done) => { const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => done(null, Buffer.concat(chunks))); }).expect(200);
            const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(response.body);
            const sheet = workbook.getWorksheet('Datos'); const headers = sheet.getRow(1).values.slice(1);
            expect(headers.slice(0, 5)).toEqual(['Proveedor', 'Material', 'Base', 'Altura', 'Stock actual']);
            expect(sheet.getCell(2, headers.indexOf('ID merma') + 1).value).toBe(id);
            const changes = mode === 'update' ? { Material: `${row.name} corregida`, 'Costo unitario': 19 }
                : { 'Stock contado': 2 };
            for (const [header, value] of Object.entries(changes)) sheet.getCell(2, headers.indexOf(header) + 1).value = value;
            if (mode === 'adjust') {
                workbook.getWorksheet('Instrucciones').getCell('B4').value = `${reason.id} | ${reason.name}`;
                workbook.getWorksheet('Instrucciones').getCell('B5').value = 'Conteo físico comprobado';
            }
            const uploaded = await request(app).post('/wastes/preview').query({ mode }).set('Cookie', cookie)
                .attach('file', await writeInventoryWorkbook(workbook), `merma-${mode}.xlsx`).expect(200);
            expect(uploaded.body.batch.preview.summary.errors).toBe(0);
            await confirm(uploaded.body.batch).expect(200);
            const saved = await prisma.waste.findUnique({ where: { id } });
            expect(saved.name).toBe(row.name); expect(Number(saved.maxUnitCost)).toBe(19);
            expect(Number(saved.currentStock)).toBe(mode === 'update' ? 3 : 2);
            expect(saved.base).toEqual(original.base); expect(saved.height).toEqual(original.height);
        }
    });

    it('rechaza negativo, motivo ausente, duplicado y recurso cruzado sin aplicar el conteo válido', async () => {
        const offer = await seedOffer('Conteo inválido');
        const valid = countRow(offer, 4);
        for (const rows of [[{ ...valid, newStock: -1 }], [valid, valid]]) {
            const batch = await preview(rows, 'materials', 'adjust');
            expect(batch.preview.summary.errors).toBeGreaterThan(0);
            await confirm(batch).expect(400);
        }
        const missing = await preview([valid], 'materials', 'adjust', {});
        expect(missing.preview.rows[0].errors.map(error => error.column)).toEqual(expect.arrayContaining([
            'Instrucciones!B4 · Motivo del ajuste', 'Instrucciones!B5 · Observaciones del ajuste'
        ]));
        await confirm(missing).expect(400);
        const crossed = await preview([valid], 'consumables', 'adjust');
        expect(crossed.preview.summary.errors).toBe(1);
        expect(Number((await prisma.supplierMaterial.findUnique({ where: { id: offer.id } })).currentStock)).toBe(2);
        expect(await prisma.stockAdjustmentDetail.count({ where: { materialId: offer.materialId } })).toBe(0);
    });

    it('conserva las versiones del archivo y revierte el lote si un movimiento cambia un saldo después de la vista previa', async () => {
        const offers = await Promise.all(['Conteo concurrente 1', 'Conteo concurrente 2'].map(seedOffer));
        const rows = offers.map(offer => countRow(offer, 6));
        const batch = await preview(rows, 'materials', 'adjust');
        await prisma.supplierMaterial.update({ where: { id: offers[1].id }, data: { currentStock: 3, convertedQuantity: 18 } });
        const before = await inventorySnapshot();
        await confirm(batch).expect(409);
        expect(await inventorySnapshot()).toEqual(before);
        const stale = await preview(rows, 'materials', 'adjust');
        expect(stale.preview.summary.errors).toBe(1);
    });

    it('registra dos partidas de merma en un AME y conserva sus entradas iniciales', async () => {
        const rows = await Promise.all(['Merma contada', 'Otra merma contada'].map(name => newRow('wastes', name)));
        await confirm(await preview(rows, 'wastes')).expect(200);
        const wastes = await Promise.all(rows.map(row => prisma.waste.findFirstOrThrow({ where: { name: row.name } })));
        const reason = await prisma.stockAdjustmentReason.findUnique({ where: { name: 'Stock inicial' } });
        const batch = await preview(wastes.map((waste, index) => ({ id: waste.id, expectedVersion: waste.version, newStock: index + 1 })),
            'wastes', 'adjust', { reasonId: `${reason.id} | ${reason.name}`, observations: 'Conteo físico de merma' });
        expect(batch.preview.summary).toMatchObject({ updates: 2, errors: 0 });
        const result = await confirm(batch).expect(200);
        const adjustment = result.body.batch.result.adjustment;
        expect(adjustment.referenceNumber).toMatch(/^AME-/);
        const document = await prisma.wasteStockAdjustment.findUniqueOrThrow({ where: { inventoryImportId: batch.id },
            include: { details: true, movement: { include: { details: true } } } });
        expect(document).toMatchObject({ ...adjustment, type: 'DECREASE', reasonId: reason.id });
        expect(document.details).toHaveLength(2);
        expect(document.movement.details).toHaveLength(2);
        for (const [index, waste] of wastes.entries()) {
            const saved = await prisma.waste.findUniqueOrThrow({ where: { id: waste.id } });
            expect(Number(saved.currentStock)).toBe(index + 1);
            expect(Number(saved.convertedQuantity)).toBe((index + 1) * 3);
            expect(await prisma.wasteStockEntry.count({ where: { wasteId: waste.id } })).toBe(1);
            const detail = document.details.find(item => item.wasteId === waste.id);
            expect(detail).toMatchObject({ reasonId: reason.id, observations: 'Conteo físico de merma' });
            expect(document.movement.details.find(item => item.wasteStockAdjustmentDetailId === detail.id)?.quantity)
                .toEqual(detail.difference);
        }
    });

    it('descarga el conteo en blanco con datos actuales, sin columnas de costo ni edición de identidad', async () => {
        const offer = await seedOffer('Plantilla conteo');
        const response = await request(app).get('/materials/template').query({ mode: 'adjust', search: offer.material.name }).set('Cookie', cookie)
            .buffer(true).parse((res, done) => { const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => done(null, Buffer.concat(chunks))); }).expect(200);
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(response.body);
        const sheet = workbook.getWorksheet('Datos');
        const headers = sheet.getRow(1).values.slice(1);
        expect(headers).toContain('Stock contado');
        expect(headers).not.toContain('Costo unitario');
        expect(sheet.getCell(2, headers.indexOf('Stock contado') + 1).value ?? '').toBe('');
        expect(sheet.getCell(2, headers.indexOf('Stock actual') + 1).value).toBe(2);
    });

    it('rechaza conteos vencidos, sin sello o con fecha alterada antes de crear un borrador', async () => {
        const offer = await seedOffer('Conteo fuera de vigencia');
        const issuedAt = Date.now() - INVENTORY_IMPORT_LIMITS.stockCountTemplateHours * 60 * 60 * 1000;
        const adjustment = await adjustmentCapture();
        const before = await inventorySnapshot();
        const drafts = await prisma.inventoryImport.count({ where: { userId: fixture.user.id } });
        const setSeal = (workbook, value) => { workbook.getWorksheet('Instrucciones').getCell(INVENTORY_STOCK_COUNT_SEAL_CELL).value = value; };
        const variants = [
            { issuedAt, alter: workbook => { workbook.modified = new Date(); } },
            { issuedAt, alter: workbook => {
                const seal = workbook.getWorksheet('Instrucciones').getCell(INVENTORY_STOCK_COUNT_SEAL_CELL).value;
                setSeal(workbook, seal.replace(/^\d+/, String(Date.now())));
            } },
            { alter: workbook => setSeal(workbook, null) },
            { alter: workbook => { workbook.getWorksheet('Instrucciones').getCell('B1').value = 'NEXUS_INVENTORY_V3'; } }
        ];
        for (const variant of variants) {
            const bytes = await inventoryWorkbook({ mode: 'adjust', rows: [countRow(offer, 3)], adjustment, ...variant });
            await request(app).post('/materials/preview').query({ mode: 'adjust' }).set('Cookie', cookie)
                .attach('file', bytes, 'conteo.xlsx').expect(400)
                .expect(({ body }) => expect(body.code).toBe('INVENTORY_IMPORT_TEMPLATE_EXPIRED'));
        }
        expect(await prisma.inventoryImport.count({ where: { userId: fixture.user.id } })).toBe(drafts);
        expect(await inventorySnapshot()).toEqual(before);
    });

    it('al perder lectura de costos, protege las ediciones sin bloquear los conteos', async () => {
        const offer = await seedOffer('Permisos recuperables');
        const editing = await preview([{ ...updateRow(offer), maxUnitCost: 17 }], 'materials', 'update');
        const counting = await preview([countRow(offer, 3)], 'materials', 'adjust');
        const user = { ...fixture.user, permissions: [PERMISSIONS.MATERIALS_READ, PERMISSIONS.MATERIALS_ADJUST_STOCK] };
        const { getInventoryImport } = await import('../../../src/services/warehouse/imports/inventoryImportService.js');
        await expect(getInventoryImport({ id: editing.id, user })).rejects.toMatchObject({ statusCode: 403 });
        expect((await getInventoryImport({ id: counting.id, user })).preview.rows[0].after).toMatchObject({ currentStock: 3 });
    });

    it('autoriza antes de analizar el archivo y mantiene el lote privado', async () => {
        await request(app).post('/materials/preview').send('archivo inválido').expect(401);
        await request(app).post('/materials/preview').set('Cookie', deniedCookie).send('archivo inválido').expect(403);
        const batch = await preview([fixture.row('Privado')]);
        await request(app).get(`/${batch.id}`).set('Cookie', deniedCookie).expect(404);
        expect(await prisma.supplierMaterial.count({ where: { material: { name: fixture.row('Privado').name } } })).toBe(0);
    });

    it.each(['materials', 'consumables', 'wastes'])('descarga Alta de %s con cantidad inicial y sus datos de captura', async resource => {
        const { createInventoryImportTemplate } = await import('../../../src/services/warehouse/imports/inventoryImportTemplateService.js');
        const bytes = await createInventoryImportTemplate({
            user: fixture.user, resource, mode: 'create', query: { supplierId: fixture.suppliers[0].id }
        });
        const { sheet } = await readExcelReport(Buffer.from(bytes), 'Datos');
        const headers = sheet.getRow(1).values.slice(1);
        expect(headers).toContain('Cantidad inicial');
        expect(headers).not.toContain('Observaciones');
        expect(headers).not.toContain('Stock actual');
        expect(headers).not.toContain('Conversión');
        expect(headers).not.toContain('Activo');
    });

    it.each([0, 1, 2])('crea dos proveedores con la plantilla anterior %i y no duplica efectos al reintentar', async legacyLayout => {
        const row = fixture.row(`Compartido ${legacyLayout}`, { isActive: 'NO', currentStock: 999, convertedQuantity: 999 });
        const buffer = await inventoryWorkbook({ legacyLayout, rows: [
            row, { ...row, supplierCode: fixture.suppliers[1].code, newStock: 3, minStock: 4.5 },
            { currentStock: 999, convertedQuantity: 999, isActive: 'NO' }
        ] });
        const { body: { batch } } = await request(app).post('/materials/preview?mode=create').set('Cookie', cookie)
            .attach('file', buffer, 'plantilla-anterior.xlsx').expect(200);
        expect(batch.preview.summary).toMatchObject({ creates: 2, errors: 0 });
        expect(batch.preview.rows.map(item => item.after)).toMatchObject([
            { isActive: true, convertedQuantity: 12 },
            { isActive: true, convertedQuantity: 18 }
        ]);
        const operationId = randomUUID();
        const completed = await confirm(batch, operationId).expect(200);
        const repeated = await confirm(batch, operationId).expect(200);
        expect(repeated.body.batch).toEqual(completed.body.batch);
        const offers = await prisma.supplierMaterial.findMany({ where: { material: { name: row.name } } });
        expect(offers).toHaveLength(2);
        expect(offers.every(item => item.isActive)).toBe(true);
        expect(completed.body.batch.result.rows.map(item => item.after)).toEqual(batch.preview.rows.map(item => item.after));
        expect(new Set(offers.map(item => item.materialId)).size).toBe(1);
        expect(offers.map(item => Number(item.currentStock)).sort()).toEqual([2, 3]);
        expect(new Map(offers.map(item => [item.supplierId, Number(item.minStock)]))).toEqual(
            new Map([[fixture.suppliers[0].id, 1], [fixture.suppliers[1].id, 4.5]]));
        expect(offers.map(item => Number(item.convertedQuantity)).sort((a,b) => a-b)).toEqual([12, 18]);
        expect(await prisma.stockAdjustmentDetail.count({ where: { materialId: offers[0].materialId } })).toBe(2);
        expect(await prisma.movementDetail.count({ where: { materialId: offers[0].materialId } })).toBe(2);
        expect(await prisma.inventoryImport.findUnique({ where: { id: batch.id } })).toMatchObject({ payload: null, preview: null, status: 'COMPLETED' });
        await confirm(batch).expect(409);
    });

    it('aplica una observación de Alta y conserva el tipo de los ajustes al reclasificar el artículo', async () => {
        const rows = [fixture.row('Alta con nota uno'), fixture.row('Alta con nota dos')];
        const observations = 'Alta de un conteo físico';
        const buffer = await inventoryWorkbook({ rows, observations });
        const { body: { batch } } = await request(app).post('/materials/preview?mode=create').set('Cookie', cookie)
            .attach('file', buffer, 'alta.xlsx').expect(200);
        expect(batch.preview.rows.map(row => row.details.observations)).toEqual([observations, observations]);
        await confirm(batch).expect(200);
        const offers = await Promise.all(rows.map(row => savedOffer(row.name)));
        const adjustments = await prisma.stockAdjustmentDetail.findMany({
            where: { materialId: { in: offers.map(offer => offer.materialId) } }
        });
        expect(adjustments).toHaveLength(2);
        expect(adjustments.every(detail => detail.observations === observations && detail.materialType === 'MATERIAL')).toBe(true);

        const [offer] = offers;
        const { material } = offer;
        const { updateMaterialCatalogEntry } = await import('../../../src/services/warehouse/materials/materialCatalogService.js');
        await updateMaterialCatalogEntry(material.id, { name: material.name, expectedVersion: material.version, type: 'CONSUMABLE' });
        expect((await prisma.material.findUniqueOrThrow({ where: { id: material.id } })).type).toBe('CONSUMABLE');
        expect((await prisma.supplierMaterial.findUniqueOrThrow({ where: { id: offer.id } })).currentStock).toEqual(offer.currentStock);
        expect((await prisma.stockAdjustmentDetail.findFirstOrThrow({ where: { materialId: material.id } })).materialType).toBe('MATERIAL');
    });

    it('edita ofertas de un artículo compartido sin cambiar el catálogo ni los saldos', async () => {
        const offer = await seedOffer('Editar compartido');
        await prisma.supplierMaterial.create({ data: { materialId: offer.materialId, supplierId: fixture.suppliers[1].id,
            maxUnitCost: 10, currentStock: 3, convertedQuantity: 18 } });
        const offers = await prisma.supplierMaterial.findMany({ where: { materialId: offer.materialId }, include: { material: true } });
        const rows = offers.map(item => ({ ...updateRow(item), minStock: item.supplierId === offer.supplierId ? 5 : 0, maxUnitCost: 22 }));
        const invalid = await preview(rows.map(row => ({ ...row, name: fixture.row('Renombrado').name })), 'materials', 'update');
        expect(invalid.preview.summary).toMatchObject({ updates: 0, errors: 2 });
        await confirm(invalid).expect(400);
        const batch = await preview(rows, 'materials', 'update');
        expect(batch.preview.summary).toMatchObject({ updates: 2, errors: 0 });
        await confirm(batch).expect(200);
        const saved = await prisma.supplierMaterial.findMany({ where: { materialId: offer.materialId }, include: { material: true } });
        expect(saved.every(item => Number(item.maxUnitCost) === 22 && item.material.version === offer.material.version)).toBe(true);
        expect(saved.map(item => Number(item.currentStock)).sort()).toEqual([2, 3]);
        expect(new Map(saved.map(item => [item.supplierId, Number(item.minStock)]))).toEqual(
            new Map([[fixture.suppliers[0].id, 5], [fixture.suppliers[1].id, 0]]));
        expect(await prisma.stockAdjustmentDetail.count({ where: { materialId: offer.materialId } })).toBe(0);
        const unchanged = await preview(saved.map(updateRow), 'materials', 'update');
        expect(unchanged.preview.summary.unchanged).toBe(2);
        await confirm(unchanged).expect(200);
        expect((await prisma.material.findUnique({ where: { id: offer.materialId } })).version).toBe(offer.material.version);
    });

    it('rechaza un archivo viejo antes de confirmar y un cambio entre vista previa y confirmación', async () => {
        const offer = await seedOffer('Versión vieja');
        const row = { ...updateRow(offer), maxUnitCost: 30 };
        const batch = await preview([row], 'materials', 'update');
        await prisma.supplierMaterial.update({ where: { id: offer.id }, data: { maxUnitCost: 29 } });
        await confirm(batch).expect(409);
        const stale = await preview([row], 'materials', 'update');
        expect(stale.preview.summary.errors).toBe(1);
        await confirm(stale).expect(400);
        expect(Number((await prisma.supplierMaterial.findUnique({ where: { id: offer.id } })).maxUnitCost)).toBe(29);
    });

    it('reutiliza la regla de PIEZA y conserva errores por fila sin aplicar filas válidas', async () => {
        await withPiecePresentation({ prisma }, async presentationId => {
            const presentation = await prisma.presentation.findUnique({ where: { id: presentationId } });
            const batch = await preview([fixture.row('Válido'), fixture.row('Fraccionario', { presentationName: presentation.name, newStock: 1.5 })]);
            expect(batch.preview.summary).toMatchObject({ creates: 1, errors: 1 });
            expect(batch.preview.rows[1].errors[0].message).toContain('enteras');
            await confirm(batch).expect(400);
            expect(await savedOffer(fixture.row('Válido').name)).toBeNull();
            const response = await request(app).get(`/${batch.id}/errors/excel`).set('Cookie', cookie)
                .buffer(true).parse((res, done) => {
                    const chunks = [];
                    res.on('data', chunk => chunks.push(chunk));
                    res.on('end', () => done(null, Buffer.concat(chunks)));
                }).expect(200).expect('Content-Type', /spreadsheetml/).expect('Cache-Control', 'no-store');
            const report = await readExcelReport(response.body);
            expect(report.workbook.worksheets.map(sheet => sheet.name)).toEqual(['Datos']);
            expect(report.rows).toEqual([['fila', 'nombre', 'columna', 'mensaje'],
                ...batch.preview.rows.flatMap(row => row.errors.map(error => [row.row, row.name, error.column, error.message]))]);
            expect((await prisma.inventoryImport.findUnique({ where: { id: batch.id } })).status).toBe('DRAFT');
        });
    });

    it('registra medidas de consumibles y permite costo cero sólo en el alta', async () => {
        const row = fixture.row('Consumible', { maxUnitCost: 0 });
        const batch = await preview([row], 'consumables');
        expect(batch.preview.rows[0].warnings).toHaveLength(1);
        await confirm(batch).expect(200);
        const saved = await savedOffer(row.name);
        expect(saved.material.type).toBe('CONSUMABLE');
        expect(Number(saved.material.base)).toBe(2);
        expect(Number(saved.material.height)).toBe(3);
        expect(Number(saved.convertedQuantity)).toBe(12);
        const invalid = await preview([updateRow(saved)], 'consumables', 'update');
        expect(invalid.preview.summary.errors).toBe(1);
    });

    it.each([['KILOGRAMO', 'KILOGRAMOS'], ['METRO LINEAL', 'METRO LINEAL']])('importa consumibles en %s sólo con unidad 1 × 1 y presentación %s', async (unitName, presentationName) => {
        const unit = await prisma.unitMeasure.create({ data: { name: unitName, symbol: randomUUID().slice(0, 8) } });
        extraUnitIds.push(unit.id);
        await prisma.presentation.upsert({ where: { name: presentationName }, update: {}, create: { name: presentationName } });
        const row = fixture.row(`Unidad ${unitName}`, { unitLabel: `${unit.symbol} · ${unit.name}`, presentationName, base: 1, height: 1 });
        const invalid = await preview([{ ...row, height: 2 }], 'consumables');
        expect(invalid.preview.summary.errors).toBe(1);
        expect(await savedOffer(row.name)).toBeNull();
        const batch = await preview([{ ...row, base: '', height: '' }], 'consumables');
        expect(batch.preview.summary.errors).toBe(0);
        await confirm(batch).expect(200);
        const saved = await savedOffer(row.name);
        expect(Number(saved.material.base)).toBe(1);
        expect(Number(saved.material.height)).toBe(1);
        expect(Number(saved.convertedQuantity)).toBe(Number(saved.currentStock));
    });

    it('crea y actualiza merma con referencia del proveedor y registra sólo las entradas positivas', async () => {
        const source = await seedOffer('Fuente de merma');
        const row = { name: fixture.row('Merma').name, supplierCode: fixture.suppliers[0].code, materialId: source.materialId,
            base: 1, height: 2, minStock: 0, maxUnitCost: 10, isActive: 'NO', convertedQuantity: 999, initialQuantity: 4 };
        const batch = await preview([row, { ...row, height: 3, initialQuantity: 0 }], 'wastes');
        expect(batch.preview.summary).toMatchObject({ creates: 2, errors: 0 });
        expect(batch.preview.rows.map(item => item.after)).toMatchObject([
            { name: source.material.name, isActive: true, convertedQuantity: 8 },
            { name: source.material.name, isActive: true, convertedQuantity: 0 }
        ]);
        const response = await confirm(batch).expect(200);
        const id = response.body.batch.result.rows[0].id;
        let waste = await prisma.waste.findUnique({ where: { id } });
        expect(waste.name).toBe(source.material.name);
        expect(waste.isActive).toBe(true);
        expect(Number(waste.currentStock)).toBe(4);
        expect(Number(waste.convertedQuantity)).toBe(8);
        expect(await prisma.wasteStockEntry.count({ where: { wasteId: id } })).toBe(1);
        const update = await preview([{ id, expectedVersion: waste.version, name: `${row.name} editada`, minStock: 1, maxUnitCost: 12, isActive: 'NO' }], 'wastes', 'update');
        await confirm(update).expect(200);
        waste = await prisma.waste.findUnique({ where: { id } });
        expect(waste.name).toBe(source.material.name);
        expect(waste.isActive).toBe(false);
        expect(Number(waste.currentStock)).toBe(4);
        expect(Number(waste.maxUnitCost)).toBe(12);
    });

    it('descarta el borrador y limpia los vencidos sin tocar recibos confirmados', async () => {
        const completed = await preview([fixture.row('Recibo que permanece')]);
        await confirm(completed).expect(200);
        const batch = await preview([fixture.row('Descartado')]);
        await request(app).delete(`/${batch.id}`).set('Cookie', cookie).expect(200);
        await confirm(batch).expect(409);
        expect(await prisma.inventoryImport.findUnique({ where: { id: batch.id } })).toMatchObject({ status: 'CANCELED', preview: null, payload: null });
        const expired = await preview([fixture.row('Vencido')]);
        await prisma.inventoryImport.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
        await confirm({ ...expired, version: expired.version + 1 }).expect(410);
        const { expireInventoryImportDrafts } = await import('../../../src/services/warehouse/imports/inventoryImportCleanup.js');
        expect(await expireInventoryImportDrafts()).toBeGreaterThanOrEqual(1);
        expect(await prisma.inventoryImport.findUnique({ where: { id: expired.id } })).toMatchObject({ status: 'EXPIRED', preview: null, payload: null });
        expect(await prisma.inventoryImport.findUnique({ where: { id: completed.id } })).toMatchObject({ status: 'COMPLETED', result: expect.any(Object) });
    });

    it.each(['create', 'adjust'])('revierte filas, saldos, historia y folios si falla el recibo de %s', async mode => {
        const offers = await Promise.all([`Rollback ${mode} A`, `Rollback ${mode} B`].map(seedOffer));
        const batch = mode === 'create' ? await preview([fixture.row('Rollback A'), fixture.row('Rollback B')])
            : await preview(offers.map(offer => countRow(offer, 0)), 'materials', 'adjust');
        expect(batch.preview.summary.errors).toBe(0);
        const inventoryBefore = await inventorySnapshot();
        await prisma.$executeRawUnsafe(`CREATE FUNCTION test_import_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id = '${batch.id}'::uuid AND NEW.status = 'COMPLETED' THEN RAISE EXCEPTION 'test receipt failure'; END IF; RETURN NEW; END $$`);
        await prisma.$executeRawUnsafe('CREATE TRIGGER test_import_failure BEFORE UPDATE ON "InventoryImport" FOR EACH ROW EXECUTE FUNCTION test_import_failure()');
        try {
            await confirm(batch).expect(500);
            expect(await savedOffer(fixture.row('Rollback A').name)).toBeNull();
            expect(await inventorySnapshot()).toEqual(inventoryBefore);
            expect(await prisma.stockAdjustment.count({ where: { inventoryImportId: batch.id } })).toBe(0);
            expect(await prisma.inventoryImport.findUnique({ where: { id: batch.id } })).toMatchObject({ status: 'DRAFT', version: batch.version });
        } finally {
            await prisma.$executeRawUnsafe('DROP TRIGGER test_import_failure ON "InventoryImport"');
            await prisma.$executeRawUnsafe('DROP FUNCTION test_import_failure()');
        }
    });

    it('serializa el mismo lote y responde rápido si otra confirmación ocupa la puerta global', async () => {
        const batch = await preview([fixture.row('Concurrente')]);
        const operationId = randomUUID();
        const results = await Promise.all([confirm(batch, operationId), confirm(batch, operationId)]);
        expect(results.map(result => result.status)).toEqual([200, 200]);
        expect(results[0].body.batch).toEqual(results[1].body.batch);
        const waiting = await preview([fixture.row('Ocupado')]);
        let release, acquired;
        const ready = new Promise(resolve => { acquired = resolve; });
        const held = new Promise(resolve => { release = resolve; });
        const lock = prisma.$transaction(async tx => { await tx.$queryRaw`SELECT pg_advisory_xact_lock(733040, 1)::text`; acquired(); await held; });
        await Promise.race([ready, lock]);
        try {
            const response = await confirm(waiting).expect(429);
            expect(response.body.code).toBe('INVENTORY_IMPORT_BUSY');
            expect(await savedOffer(fixture.row('Ocupado').name)).toBeNull();
        } finally { release(); await lock; }
    });

    it('calcula las medidas y peso neto de ROLLO con las reglas existentes', async () => {
        const existing = await prisma.presentation.findUnique({ where: { name: 'ROLLO' } });
        const roll = existing ?? await prisma.presentation.create({ data: { name: 'ROLLO' } });
        if (!existing) fixture.extraPresentations.push(roll.id);
        const source = await prisma.material.create({ data: { name: fixture.row('Rollo fuente').name,
            presentationId: roll.id, unitMeasureId: fixture.unit.id, base: 2, height: 10 } });
        await prisma.supplierMaterial.create({ data: { materialId: source.id, supplierId: fixture.suppliers[0].id, maxUnitCost: 10 } });
        const row = { name: fixture.row('Rollo merma').name, supplierCode: fixture.suppliers[0].code, materialId: source.id,
            minStock: 0, maxUnitCost: 10, isActive: 'SI', initialQuantity: 2, coneWeightKg: 1, totalWeightKg: 5, referenceRollTotalWeightKg: 11 };
        const batch = await preview([row], 'wastes');
        expect(batch.preview.summary.errors).toBe(0);
        const response = await confirm(batch).expect(200);
        const waste = await prisma.waste.findUnique({ where: { id: response.body.batch.result.rows[0].id } });
        expect([Number(waste.base), Number(waste.height), Number(waste.weightKg), Number(waste.currentStock), Number(waste.convertedQuantity)])
            .toEqual([2, 4, 4, 2, 16]);
    });

    it('publica la ruta multipart en la aplicación real y rechaza cargas fuera del contrato', async () => {
        const { createApp } = await import('../../../src/app.js');
        const actual = createApp();
        const buffer = await inventoryWorkbook({ rows: [fixture.row('Aplicación real')] });
        const response = await request(actual).post('/api/warehouse/inventory-imports/materials/preview').set('Cookie', cookie)
            .attach('file', buffer, 'inventario.xlsx').expect(200);
        expect(response.body.batch.preview.summary.errors).toBe(0);
        const requestId = response.headers['x-request-id'];
        expect(requestId).toMatch(/^[a-f0-9-]{36}$/);
        await vi.waitFor(async () => {
            const audit = await prisma.criticalWriteAudit.findFirst({ where: { requestId } });
            expect(audit).toMatchObject({ actorId: fixture.user.id, statusCode: 200, action: 'CREATE' });
        });
        await request(actual).post('/api/warehouse/inventory-imports/materials/preview').set('Cookie', cookie)
            .attach('file', Buffer.alloc(2 * 1024 * 1024 + 1), 'inventario.xlsx').expect(413);
        await request(actual).post('/api/warehouse/inventory-imports/materials/preview').set('Cookie', cookie)
            .field('resource', 'wastes').attach('file', buffer, 'inventario.xlsx').expect(400);
        await request(actual).post('/api/warehouse/inventory-imports/materials/preview').set('Cookie', cookie)
            .attach('file', buffer, 'inventario.csv').expect(400);
    });

    it('descarga IDs y versiones y actualiza el costo de la misma oferta al subir el Excel', async () => {
        const offer = await seedOffer('Plantilla actual');
        const { createInventoryImportTemplate } = await import('../../../src/services/warehouse/imports/inventoryImportTemplateService.js');
        const bytes = await createInventoryImportTemplate({ user: fixture.user, resource: 'materials', mode: 'update', query: { supplierId: fixture.suppliers[0].id, search: 'Plantilla actual' } });
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(Buffer.from(bytes));
        const sheet = workbook.getWorksheet('Datos');
        const headers = sheet.getRow(1).values.slice(1);
        expect(headers.slice(0, 10)).toEqual(['Proveedor', 'Material', 'Base', 'Altura', 'Stock actual', 'Stock mínimo', 'Presentación', 'Conversión', 'Unidad', 'Costo unitario']);
        expect(['ID material', 'ID proveedor', 'Versión proveedor', 'Versión material'].map(header => sheet.getCell(2, headers.indexOf(header) + 1).value))
            .toEqual([offer.materialId, offer.supplierId, offer.version, offer.material.version]);
        const maxUnitCost = 27;
        sheet.getCell(2, headers.indexOf('Costo unitario') + 1).value = maxUnitCost;
        const response = await request(app).post('/materials/preview?mode=update').set('Cookie', cookie)
            .attach('file', await writeInventoryWorkbook(workbook), 'actualizar.xlsx').expect(200);
        const batch = response.body.batch;
        expect(batch.preview.summary).toMatchObject({ updates: 1, errors: 0 });
        expect(batch.preview.rows[0]).toMatchObject({ id: offer.materialId, before: { maxUnitCost: Number(offer.maxUnitCost) }, after: { maxUnitCost } });
        await confirm(batch).expect(200);
        const saved = await prisma.supplierMaterial.findUnique({ where: { id: offer.id }, include: { material: true } });
        expect(saved.material).toMatchObject({ id: offer.materialId, name: offer.material.name });
        expect(Number(saved.maxUnitCost)).toBe(maxUnitCost);
        expect(Number(saved.currentStock)).toBe(2);
    });

    it('informa IDs de proveedor inválidos por fila sin abortar toda la vista previa', async () => {
        const offer = await seedOffer('Proveedor inválido');
        const batch = await preview([{ ...updateRow(offer), supplierId: 'no-es-uuid' }], 'materials', 'update');
        expect(batch.preview.summary.errors).toBe(1);
        expect(batch.preview.rows[0].errors).toContainEqual(expect.objectContaining({ column: 'ID proveedor' }));
        expect(Number((await prisma.supplierMaterial.findUnique({ where: { id: offer.id } })).maxUnitCost)).toBe(10);
    });

    it.each(['materials', 'consumables', 'wastes'])('%s: un repetido dentro del Excel bloquea también las filas nuevas válidas', async resource => {
        const row = await newRow(resource, `Duplicado interno ${resource}`);
        const valid = await newRow(resource, `Fila válida interna ${resource}`);
        const before = await inventorySnapshot();
        const batch = await preview([valid, row, { ...row, name: `  ${row.name}  `, newStock: 9, initialQuantity: 9 }], resource);
        expect(batch.preview.summary).toMatchObject({ total: 3, creates: 2, errors: 1 });
        expect(batch.preview.rows[2].errors).toContainEqual(expect.objectContaining({ column: 'Material', message: expect.stringContaining('fila 3') }));
        await confirm(batch).expect(400);
        expect(await inventorySnapshot()).toEqual(before);
    });

    it.each(['materials', 'consumables', 'wastes'])('%s: un registro ya existente bloquea todo el archivo sin sumar stock', async resource => {
        const row = await newRow(resource, `Duplicado existente ${resource}`);
        const existing = await preview([row], resource);
        expect(existing.preview.summary.errors).toBe(0);
        await confirm(existing).expect(200);
        const valid = await newRow(resource, `Fila válida externa ${resource}`);
        const before = await inventorySnapshot();
        const batch = await preview([valid, { ...row, newStock: 8, initialQuantity: 8 }], resource);
        expect(batch.preview.summary).toMatchObject({ creates: 1, errors: 1 });
        expect(batch.preview.rows[1].errors).toContainEqual(expect.objectContaining({ column: 'Material', message: expect.stringMatching(/ya existe|ya está registrada/) }));
        await confirm(batch).expect(400);
        expect(await inventorySnapshot()).toEqual(before);
    });

    it('un duplicado registrado después de validar deja todo el lote sin aplicar al confirmar', async () => {
        const valid = fixture.row('Válido antes de carrera');
        const repeated = fixture.row('Duplicado por carrera');
        const batch = await preview([valid, repeated]);
        expect(batch.preview.summary.errors).toBe(0);
        await seedOffer('Duplicado por carrera');
        const before = await inventorySnapshot();
        const response = await confirm(batch).expect(409);
        expect(response.body).toMatchObject({ code: 'INVENTORY_IMPORT_CONFLICT', meta: { rows: [expect.objectContaining({ row: 3, action: 'error' })] } });
        expect(await inventorySnapshot()).toEqual(before);
        expect(await savedOffer(valid.name)).toBeNull();
    });

    it('una fila sin ID en Actualizar datos no se convierte en un alta', async () => {
        const before = await inventorySnapshot();
        const batch = await preview([{ name: fixture.row('Actualización sin ID').name, supplierId: fixture.suppliers[0].id,
            expectedVersion: 0, expectedMaterialVersion: 0, minStock: 1, maxUnitCost: 10, isActive: 'SI' }], 'materials', 'update');
        expect(batch.preview.summary).toMatchObject({ creates: 0, updates: 0, errors: 1 });
        expect(batch.preview.rows[0].errors).toContainEqual(expect.objectContaining({ column: 'ID material' }));
        await confirm(batch).expect(400);
        expect(await inventorySnapshot()).toEqual(before);
    });

    it('el alta de merma usa la opción del catálogo sin capturar un ID nuevo', async () => {
        const source = await seedOffer('Referencia seleccionable');
        const { createInventoryImportTemplate } = await import('../../../src/services/warehouse/imports/inventoryImportTemplateService.js');
        const bytes = await createInventoryImportTemplate({ user: fixture.user, resource: 'wastes', mode: 'create', query: { supplierId: source.supplierId, search: source.material.name } });
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(Buffer.from(bytes));
        const catalog = workbook.getWorksheet('Catalogos');
        const headers = catalog.getRow(1).values.slice(1);
        expect(headers).toContain('Material de referencia');
        expect(headers).toContain('Proveedor (código | nombre)');
        const reference = catalog.getCell(2, headers.indexOf('Material de referencia') + 1).value;
        expect(reference).toContain(`${source.materialId} | ${source.material.name}`);
        const data = { supplierCode: catalog.getCell(2, headers.indexOf('Proveedor (código | nombre)') + 1).value,
            materialId: reference, base: 1.5, height: 2, minStock: 0, maxUnitCost: 10, isActive: 'SI', initialQuantity: 3 };
        const columns = getImportConfig('wastes', 'create').columns;
        expect(columns.map(([header]) => header)).not.toContain('ID merma');
        workbook.getWorksheet('Datos').getRow(2).values = columns.map(([, key]) => data[key] ?? '');
        const response = await request(app).post('/wastes/preview').set('Cookie', cookie)
            .attach('file', await writeInventoryWorkbook(workbook), 'mermas.xlsx').expect(200);
        const batch = response.body.batch;
        expect(batch.preview.summary).toMatchObject({ creates: 1, errors: 0 });
        const confirmed = await confirm(batch).expect(200);
        const waste = await prisma.waste.findUnique({ where: { id: confirmed.body.batch.result.rows[0].id } });
        expect(waste).toMatchObject({ name: source.material.name, sourceMaterialId: source.materialId });
        expect(Number(waste.currentStock)).toBe(3);
    });
});
