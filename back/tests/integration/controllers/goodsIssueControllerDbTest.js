import { DEPARTMENT_KEYS } from '../../../src/constants/departments.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';
import { withPiecePresentation } from '../../helpers/withPiecePresentation.js';
import { ROLE_KEYS } from '../../../src/constants/roles.js';
import { PERMISSIONS } from '../../../src/shared/constants/permissions.js';
import { resolveDatabaseUrl } from '../../../src/lib/databaseUrl.js';
import { issueReturnValidation } from '../../../src/validators/forms/issueReturnValidations.js';
import { consumableIssueUpdateValidation, goodsIssueUpdateValidation } from '../../../src/validators/forms/goodsIssueValidations.js';
import { validate } from '../../../src/middleware/validatorMiddleware.js';
import { validateGoodsIssueDetailsArray } from '../../../src/validators/fields/fieldsValidator.js';

const suffix = Math.random().toString(36).slice(2, 8);
const ids = {};
const issues = {};
let app;
let prisma;
let sessionAccesses;
let sessionUserId;
const reportFinders = {};
const rollNames = [];
const externalProviderIds = [];
const extraSuppliers = [];
const extraArticles = [];
let sessionPermissions;
const issuePath = resource => `/goods-issues/${resource === 'consumable' ? 'consumables' : 'materials'}`;

const header = () => ({
    requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client,
    departmentId: ids.department, projectNumber: 'CTX-100',
    requestDate: '2026-10-07T12:30:00.000Z', observations: 'Salida aislada por contexto'
});
const detail = resource => ({ materialId: ids[resource], supplierId: ids.supplier, quantity: 2 });
const createIssue = resource => request(app).post(issuePath(resource)).send({ ...header(), details: [detail(resource)] });
const folioMigration = readFileSync(new URL(
    '../../../prisma/migrations/20261012120000_split_goods_issue_reference_prefixes/migration.sql', import.meta.url
), 'utf8');

// Temporary tables copy the real PostgreSQL columns, defaults and unique indexes.
// Migration SQL runs unchanged while permanent fixtures remain untouched.
const withFolioMigrationTables = async callback => {
    const connection = new pg.Client({ connectionString: resolveDatabaseUrl({ nodeEnv: 'test', preferDirectUrl: true }) });
    await connection.connect();
    try {
        await connection.query(`
            CREATE TEMP TABLE "GoodsIssue" (LIKE public."GoodsIssue" INCLUDING ALL);
            CREATE TEMP TABLE "ReferenceNumberCounter" (LIKE public."ReferenceNumberCounter" INCLUDING ALL);
            CREATE TEMP TABLE "WasteIssue" (LIKE public."WasteIssue" INCLUDING ALL);
            CREATE TEMP TABLE "WasteStockAdjustment" (LIKE public."WasteStockAdjustment" INCLUDING ALL);
        `);
        await connection.query(
            'INSERT INTO "GoodsIssue" SELECT * FROM public."GoodsIssue" WHERE "id" = ANY($1::uuid[])',
            [[issues.material.id, issues.consumable.id]]
        );
        await callback(connection);
    } finally {
        await connection.end();
    }
};

const getIssueCounter = prefix => prisma.referenceNumberCounter.findUnique({
    where: { prefix_year: { prefix, year: new Date().getFullYear() } }
});

const cleanCreatedRecords = async () => {
    if (!prisma || !ids.department) return;
    const rows = await prisma.goodsIssue.findMany({ where: { departmentId: ids.department }, select: { id: true } });
    const issueIds = rows.map(row => row.id);
    const movements = await prisma.inventoryMovement.findMany({ where: { goodsIssueId: { in: issueIds } }, select: { id: true } });
    await prisma.goodsIssueReturn.deleteMany({ where: { goodsIssueId: { in: issueIds } } });
    await prisma.goodsIssueDetail.updateMany({ where: { goodsIssueId: { in: issueIds }, rollCutId: { not: null } }, data: { rollCutId: null } });
    await prisma.goodsIssueRollCutWaste.deleteMany({ where: { wasteStockEntry: { createdById: ids.user } } });
    const wasteEntries = await prisma.wasteStockEntry.findMany({
        where: { createdById: ids.user }, select: { id: true, wasteMovementId: true }
    });
    const wasteMovementIds = wasteEntries.map(entry => entry.wasteMovementId);
    await prisma.wasteStockEntry.deleteMany({ where: { id: { in: wasteEntries.map(entry => entry.id) } } });
    await prisma.wasteMovementDetail.deleteMany({ where: { movementId: { in: wasteMovementIds } } });
    await prisma.wasteMovement.deleteMany({ where: { id: { in: wasteMovementIds } } });
    await prisma.waste.deleteMany({ where: { supplierId: ids.supplier } });
    await prisma.goodsIssueRollCut.deleteMany({ where: { sourceMovementDetail: { movementId: { in: movements.map(row => row.id) } } } });
    await prisma.movementDetail.deleteMany({ where: { movementId: { in: movements.map(row => row.id) } } });
    await prisma.inventoryMovement.deleteMany({ where: { goodsIssueId: { in: issueIds } } });
    await prisma.goodsIssueDetail.deleteMany({ where: { goodsIssueId: { in: issueIds } } });
    await prisma.goodsIssue.deleteMany({ where: { id: { in: issueIds } } });
    await prisma.issueExternalContact.deleteMany({ where: { providerId: { in: externalProviderIds } } });
    await prisma.issueExternalProvider.deleteMany({ where: { id: { in: externalProviderIds } } });
    await prisma.supplierMaterial.deleteMany({ where: { supplierId: { in: [ids.supplier, ...extraSuppliers] } } });
    await prisma.material.deleteMany({ where: { id: { in: [ids.material, ids.consumable, ...extraArticles] } } });
    await prisma.material.deleteMany({ where: { name: { in: rollNames } } });
    await prisma.supplier.deleteMany({ where: { id: { in: [ids.supplier, ...extraSuppliers] } } });
    await prisma.client.delete({ where: { id: ids.client } });
    await prisma.person.deleteMany({ where: { id: { in: [ids.requester, ids.advisor] } } });
    await prisma.department.delete({ where: { id: ids.department } });
    await prisma.presentation.delete({ where: { id: ids.presentation } });
    await prisma.unitMeasure.delete({ where: { id: ids.unit } });
    await prisma.documentOperation.deleteMany({ where: { userId: ids.user } });
    await prisma.criticalWriteAudit.deleteMany({ where: { actorId: ids.user } });
    await prisma.user.delete({ where: { id: ids.user } });
};

describe('aislamiento HTTP y persistencia de salidas de materiales y consumibles', () => {
    beforeAll(async () => {
        prisma = (await import('../../../src/lib/prisma.js')).prisma;
        ids.user = (await prisma.user.create({ data: { name: `IT Roll cut ${suffix}`, password: 'integration-only' } })).id;
        const controllers = {
            material: await import('../../../src/controllers/api/warehouse/goodsIssues/materials/materialGoodsIssueController.js'),
            consumable: await import('../../../src/controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueController.js')
        };
        reportFinders.material = (await import('../../../src/services/warehouse/goodsIssues/materials/materialGoodsIssueService.js')).findMaterialGoodsIssueReportRows;
        reportFinders.consumable = (await import('../../../src/services/warehouse/goodsIssues/consumables/consumableGoodsIssueService.js')).findConsumableGoodsIssueReportRows;
        const { getAllMaterials, removeMaterial } = await import('../../../src/controllers/api/warehouse/materialController.js');
        const { getAllConsumables, removeConsumable } = await import('../../../src/controllers/api/warehouse/consumableController.js');
        app = createControllerTestApp({ registerRoutes: router => {
            router.use((req, _res, next) => {
                req.user = {
                    id: sessionUserId ?? ids.user,
                    accesses: sessionAccesses ?? [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN }],
                    permissions: sessionPermissions ?? [PERMISSIONS.MATERIALS_WRITE]
                };
                next();
            });
            router.get('/materials', getAllMaterials);
            router.delete('/materials/:id', removeMaterial);
            router.get('/consumables', getAllConsumables);
            router.delete('/consumables/:id', removeConsumable);
            for (const [resource, label] of [['material', 'Material'], ['consumable', 'Consumable']]) {
                const path = issuePath(resource);
                const controller = controllers[resource];
                router.get(`${path}/:id`, controller[`get${label}GoodsIssue`]);
                router.get(path, controller[`getAll${label}GoodsIssues`]);
                router.post(path, validateGoodsIssueDetailsArray({
                    requireSupplier: resource === 'material', allowProjectQuantity: true
                }), validate, controller[`register${label}GoodsIssue`]);
                router.patch(`${path}/:id`, resource === 'consumable' ? consumableIssueUpdateValidation : goodsIssueUpdateValidation, validate, controller[`edit${label}GoodsIssue`]);
                router.patch(`${path}/:id/header`, controller[`edit${label}GoodsIssueHeader`]);
                router.patch(`${path}/:id/details`, controller[`edit${label}GoodsIssueDetails`]);
                router.post(`${path}/:id/details`, validateGoodsIssueDetailsArray({ requireSupplier: resource === 'material' }), validate, controller[`register${label}GoodsIssueDetails`]);
                router.patch(`${path}/:id/details/:detailId/returns`, issueReturnValidation, validate, controller[`register${label}GoodsIssueDetailReturn`]);
            }
        } });
        for (const name of ['Pendiente', 'Surtido parcial', 'Surtido', 'Cancelado']) {
            await prisma.fulfillmentStatus.upsert({ where: { name }, update: {}, create: { name } });
        }
        for (const name of ['Aprobada', 'Cancelada']) {
            await prisma.status.upsert({ where: { name }, update: {}, create: { name } });
        }
        ids.unit = (await prisma.unitMeasure.create({ data: { name: `IT GI Unit ${suffix}`, symbol: `g${suffix}` } })).id;
        ids.presentation = (await prisma.presentation.create({ data: { name: `IT GI Presentation ${suffix}` } })).id;
        ids.supplier = (await prisma.supplier.create({ data: {
            codeNumber: Number.parseInt(Date.now().toString().slice(-8)), code: `GI${suffix}`,
            legalName: `IT GI Legal ${suffix}`, tradeName: `IT GI Supplier ${suffix}`
        } })).id;
        for (const [resource, type] of [['material', 'MATERIAL'], ['consumable', 'CONSUMABLE']]) {
            ids[resource] = (await prisma.material.create({ data: {
                name: `IT GI ${resource} ${suffix}`, type, presentationId: ids.presentation, unitMeasureId: ids.unit
            } })).id;
            await prisma.supplierMaterial.create({ data: {
                materialId: ids[resource], supplierId: ids.supplier, maxUnitCost: 10,
                currentStock: 10, convertedQuantity: 10
            } });
        }
        ids.department = (await prisma.department.create({ data: { name: `IT GI Area ${suffix}` } })).id;
        ids.requester = (await prisma.person.create({ data: { fullName: `IT GI Requester ${suffix}` } })).id;
        ids.advisor = (await prisma.person.create({ data: { fullName: `IT GI Advisor ${suffix}` } })).id;
        ids.client = (await prisma.client.create({ data: { name: `IT GI Client ${suffix}`, advisorId: ids.advisor } })).id;
        for (const resource of ['material', 'consumable']) {
            const response = await createIssue(resource).expect(200);
            issues[resource] = response.body.goodsIssue;
            expect(issues[resource].type).toBe(resource === 'consumable' ? 'CONSUMABLE' : 'MATERIAL');
            expect(issues[resource].referenceNumber).toMatch(
                new RegExp(`^${resource === 'consumable' ? 'SCO' : 'SMA'}-${new Date().getFullYear()}-\\d{6,}$`)
            );
            expect((await prisma.goodsIssue.findUnique({ where: { id: issues[resource].id } })).type)
                .toBe(issues[resource].type);
        }
        const { id, details, createdAt, updatedAt, ...mixedData } = await prisma.goodsIssue.findUnique({
            where: { id: issues.material.id }, include: { details: true }
        });
        issues.mixed = await prisma.goodsIssue.create({ data: {
            ...mixedData, referenceNumber: `IT-GI-MIX-${suffix}`,
            details: { create: ['material', 'consumable'].map(resource => ({
                materialId: ids[resource], supplierId: ids.supplier,
                materialName: `IT GI ${resource} ${suffix}`, quantity: 2, convertedQuantity: 2,
                maxUnitCost: 10, fulfillmentStatusId: details[0].fulfillmentStatusId
            })) }
        } });
    });

    const createRoll = async ({ name, stock = 1, height = 50 }) => {
        const presentation = await prisma.presentation.upsert({
            where: { name: 'ROLLO' }, update: {}, create: { name: 'ROLLO' }
        });
        const unit = await prisma.unitMeasure.upsert({
            where: { name_symbol: { name: 'METROS CUADRADOS', symbol: 'M2' } },
            update: {}, create: { name: 'METROS CUADRADOS', symbol: 'M2' }
        });
        rollNames.push(name);
        const material = await prisma.material.create({ data: {
            name, base: 2, height, presentationId: presentation.id, unitMeasureId: unit.id
        } });
        await prisma.supplierMaterial.create({ data: {
            materialId: material.id, supplierId: ids.supplier, maxUnitCost: 10,
            currentStock: stock, convertedQuantity: stock * height * 2
        } });
        return material;
    };
    const stockOf = materialId => prisma.supplierMaterial.findUnique({
        where: { supplierId_materialId: { supplierId: ids.supplier, materialId } }
    });
    const requestCuts = (materialId, heights, supplyImmediately) => request(app)
        .post(issuePath('material'))
        .send({
            ...header(), supplyImmediately,
            details: heights.map(quantity => ({ materialId, supplierId: ids.supplier, quantity, rollGroup: 1 }))
        });
    const supplyCuts = issue => request(app).patch(`${issuePath('material')}/${issue.id}/details`).send({
        details: issue.details.map(line => ({
            id: line.id, isSupplied: true, rollGroup: 1, quantityToSupply: Number(line.quantity),
            expectedSuppliedQuantity: 0, projectConvertedQuantity: Number(line.convertedQuantity)
        }))
    });

    it.each(['material', 'consumable'])('rechaza %s sin costo y no confía en el costo enviado', async resource => {
        const where = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
        const beforeCount = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
        try {
            for (const maxUnitCost of [null, 0]) {
                await prisma.supplierMaterial.update({ where, data: { maxUnitCost } });
                const before = await prisma.supplierMaterial.findUnique({ where });
                const response = await request(app).post(issuePath(resource)).send({
                    ...header(), details: [{ ...detail(resource), maxUnitCost: 999 }]
                }).expect(409);
                expect(response.body.code).toBe('GOODS_ISSUE_MISSING_MAX_UNIT_COST');
                expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(beforeCount);
                expect(await prisma.supplierMaterial.findUnique({ where })).toEqual(before);
            }
        } finally {
            await prisma.supplierMaterial.update({ where, data: { maxUnitCost: 10 } });
        }
    });

    afterAll(cleanCreatedRecords);

    it.each([['material', 'MATERIAL', '/materials'], ['consumable', 'CONSUMABLE', '/consumables']])(
        'conserva el vínculo de %s con saldo cero cuando un detalle registra proveedor',
        async (resource, type, warehousePath) => {
            const article = await prisma.material.create({ data: {
                name: `IT GI Vínculo ${resource} ${suffix}`, type,
                presentationId: ids.presentation, unitMeasureId: ids.unit
            } });
            const offer = await prisma.supplierMaterial.create({
                data: { materialId: article.id, supplierId: ids.supplier, maxUnitCost: 10 }
            });
            let issue;
            try {
                const list = () => request(app).get(warehousePath).query({ search: article.name }).expect(200);
                expect((await list()).body.data[0]).toMatchObject({ id: offer.id, canDelete: true });
                const created = await request(app).post(issuePath(resource)).send({
                    ...header(), details: [{ ...detail(resource), materialId: article.id }]
                }).expect(200);
                issue = created.body.goodsIssue;
                const states = await prisma.fulfillmentStatus.findMany({
                    where: { name: { in: ['Pendiente', 'Surtido parcial', 'Surtido', 'Cancelado'] } },
                    select: { id: true }
                });
                expect(states).toHaveLength(4);
                // Aísla el estado de la salida del saldo y de sus movimientos.
                for (const { id: fulfillmentStatusId } of states) {
                    await prisma.goodsIssueDetail.update({
                        where: { id: issue.details[0].id }, data: { fulfillmentStatusId, supplierId: ids.supplier }
                    });
                    expect((await list()).body.data[0]).toMatchObject({ id: offer.id, canDelete: false });
                    await request(app).delete(`${warehousePath}/${offer.id}`).expect(409)
                        .expect(response => expect(response.body.code).toBe('MATERIAL_DELETE_HISTORY_CONFLICT'));
                }
                expect(await prisma.supplierMaterial.findUnique({ where: { id: offer.id } })).toEqual(offer);
            } finally {
                if (issue) {
                    await prisma.goodsIssueDetail.deleteMany({ where: { goodsIssueId: issue.id } });
                    await prisma.goodsIssue.delete({ where: { id: issue.id } });
                }
                await prisma.supplierMaterial.deleteMany({ where: { id: offer.id } });
                await prisma.material.delete({ where: { id: article.id } });
            }
        }
    );

    it('clasifica las salidas históricas con la misma regla de la migración de compras', async () => {
        await prisma.goodsIssue.updateMany({ where: { departmentId: ids.department }, data: { type: 'MATERIAL' } });
        const migration = readFileSync(new URL('../../../prisma/migrations/20261007000000_add_goods_issue_type/migration.sql', import.meta.url), 'utf8');
        await prisma.$executeRawUnsafe(migration.split(';')[1]);
        expect((await prisma.goodsIssue.findUnique({ where: { id: issues.material.id } })).type).toBe('MATERIAL');
        expect((await prisma.goodsIssue.findUnique({ where: { id: issues.consumable.id } })).type).toBe('CONSUMABLE');
        expect((await prisma.goodsIssue.findUnique({ where: { id: issues.mixed.id } })).type).toBe('MATERIAL');
    });

    it('convierte los folios legados por tipo, conserva sus datos y no disminuye contadores al repetirse', async () => {
        await withFolioMigrationTables(async connection => {
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2025-000005', issues.material.id]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000008', issues.consumable.id]);
            await connection.query(`INSERT INTO "ReferenceNumberCounter" ("prefix", "year", "counter") VALUES
                ('SAL', 2025, 12), ('SAL', 2026, 20), ('SAL-MAT', 2026, 40), ('SAL-MER', 2026, 9), ('REC', 2026, 6)`);
            const before = (await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "id"')).rows;

            await connection.query(folioMigration);

            const after = (await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "id"')).rows;
            expect(after).toEqual(before.map(row => ({
                ...row, referenceNumber: row.type === 'CONSUMABLE' ? 'SAL-CON-2026-000008' : 'SAL-MAT-2025-000005'
            })));
            const counters = (await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter" ORDER BY "prefix", "year"')).rows;
            expect(counters).toEqual(expect.arrayContaining([
                { prefix: 'SAL-MAT', year: 2025, counter: 12 },
                { prefix: 'SAL-CON', year: 2025, counter: 12 },
                { prefix: 'SAL-MAT', year: 2026, counter: 40 },
                { prefix: 'SAL-CON', year: 2026, counter: 20 },
                { prefix: 'SAL', year: 2026, counter: 20 },
                { prefix: 'SAL-MER', year: 2026, counter: 9 },
                { prefix: 'REC', year: 2026, counter: 6 }
            ]));

            await connection.query(folioMigration);
            expect((await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "id"')).rows).toEqual(after);
            expect((await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter" ORDER BY "prefix", "year"')).rows).toEqual(counters);
        });
    });

    it('usa los máximos emitidos cuando no existe el contador anterior y conserva referencias personalizadas', async () => {
        await withFolioMigrationTables(async connection => {
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-1000000', issues.material.id]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['IT-CUSTOM-CONSUMABLE', issues.consumable.id]);

            await connection.query(folioMigration);

            const material = (await connection.query('SELECT "referenceNumber" FROM "GoodsIssue" WHERE "id" = $1', [issues.material.id])).rows[0];
            const consumable = (await connection.query('SELECT "referenceNumber" FROM "GoodsIssue" WHERE "id" = $1', [issues.consumable.id])).rows[0];
            expect(material.referenceNumber).toBe('SAL-MAT-2026-1000000');
            expect(consumable.referenceNumber).toBe('IT-CUSTOM-CONSUMABLE');
            expect((await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter"')).rows)
                .toEqual([{ prefix: 'SAL-MAT', year: 2026, counter: 1000000 }]);
        });
    });

    it('revierte toda la conversión si el folio destino ya existe', async () => {
        await withFolioMigrationTables(async connection => {
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000005', issues.material.id]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000008', issues.consumable.id]);
            const original = (await connection.query('SELECT * FROM "GoodsIssue" WHERE "id" = $1', [issues.material.id])).rows[0];
            await connection.query('INSERT INTO "GoodsIssue" SELECT * FROM jsonb_populate_record(NULL::"GoodsIssue", $1::jsonb)', [
                JSON.stringify({ ...original, id: randomUUID(), referenceNumber: 'SAL-MAT-2026-000005' })
            ]);
            await connection.query(`INSERT INTO "ReferenceNumberCounter" ("prefix", "year", "counter") VALUES ('SAL', 2026, 20)`);
            const before = (await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "id"')).rows;

            await expect(connection.query(folioMigration)).rejects.toMatchObject({ code: '23505' });
            await connection.query('ROLLBACK');

            expect((await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "id"')).rows).toEqual(before);
            expect((await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter"')).rows)
                .toEqual([{ prefix: 'SAL', year: 2026, counter: 20 }]);
        });
    });

    it('admite una instalación nueva sin salidas ni contadores', async () => {
        await withFolioMigrationTables(async connection => {
            await connection.query('DELETE FROM "GoodsIssue"');
            await connection.query(folioMigration);
            expect((await connection.query('SELECT * FROM "GoodsIssue"')).rows).toEqual([]);
            expect((await connection.query('SELECT * FROM "ReferenceNumberCounter"')).rows).toEqual([]);
        });
    });

    it('conserva las salidas SAL-MER y su contador sin incorporarlos a las series de artículos', async () => {
        await withFolioMigrationTables(async connection => {
            const source = (await connection.query('SELECT * FROM "GoodsIssue" WHERE "id" = $1', [issues.material.id])).rows[0];
            await connection.query('INSERT INTO "WasteIssue" SELECT * FROM jsonb_populate_record(NULL::"WasteIssue", $1::jsonb)', [
                JSON.stringify({ ...source, id: randomUUID(), createdById: randomUUID(), referenceNumber: 'SAL-MER-2026-005000' })
            ]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000005', issues.material.id]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000008', issues.consumable.id]);
            await connection.query(`INSERT INTO "ReferenceNumberCounter" ("prefix", "year", "counter") VALUES
                ('SAL', 2026, 10), ('SAL-MER', 2026, 6000)`);
            const wastes = (await connection.query('SELECT * FROM "WasteIssue"')).rows;

            await connection.query(folioMigration);

            expect((await connection.query('SELECT * FROM "WasteIssue"')).rows).toEqual(wastes);
            expect((await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter" WHERE "prefix" = $1', ['SAL-MER'])).rows)
                .toEqual([{ prefix: 'SAL-MER', year: 2026, counter: 6000 }]);
            expect((await connection.query('SELECT "prefix", "counter" FROM "ReferenceNumberCounter" WHERE "prefix" IN ($1, $2) ORDER BY "prefix"', ['SAL-MAT', 'SAL-CON'])).rows)
                .toEqual([{ prefix: 'SAL-CON', counter: 10 }, { prefix: 'SAL-MAT', counter: 10 }]);
        });
    });

    it('respeta la distinción de merma después de la migración histórica SM a SAL-MER', async () => {
        await withFolioMigrationTables(async connection => {
            const source = (await connection.query('SELECT * FROM "GoodsIssue" WHERE "id" = $1', [issues.material.id])).rows[0];
            await connection.query('INSERT INTO "WasteIssue" SELECT * FROM jsonb_populate_record(NULL::"WasteIssue", $1::jsonb)', [
                JSON.stringify({ ...source, id: randomUUID(), createdById: randomUUID(), referenceNumber: 'SM-2026-000007' })
            ]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000007', issues.material.id]);
            await connection.query('UPDATE "GoodsIssue" SET "referenceNumber" = $1 WHERE "id" = $2', ['SAL-2026-000008', issues.consumable.id]);
            await connection.query(`INSERT INTO "ReferenceNumberCounter" ("prefix", "year", "counter") VALUES
                ('SM', 2026, 9), ('SAL', 2026, 10)`);
            const wasteMigration = readFileSync(new URL(
                '../../../prisma/migrations/20260814150000_align_waste_reference_prefixes/migration.sql', import.meta.url
            ), 'utf8');

            await connection.query(wasteMigration);
            const convertedWaste = (await connection.query('SELECT * FROM "WasteIssue"')).rows;
            await connection.query(folioMigration);

            expect(convertedWaste[0].referenceNumber).toBe('SAL-MER-2026-000007');
            expect((await connection.query('SELECT * FROM "WasteIssue"')).rows).toEqual(convertedWaste);
            expect((await connection.query('SELECT "prefix", "year", "counter" FROM "ReferenceNumberCounter" WHERE "prefix" = $1', ['SAL-MER'])).rows)
                .toEqual([{ prefix: 'SAL-MER', year: 2026, counter: 9 }]);
            expect((await connection.query('SELECT "prefix" FROM "ReferenceNumberCounter" WHERE "prefix" = $1', ['SM'])).rows).toEqual([]);
            expect((await connection.query('SELECT "referenceNumber" FROM "GoodsIssue" ORDER BY "referenceNumber"')).rows)
                .toEqual([{ referenceNumber: 'SAL-CON-2026-000008' }, { referenceNumber: 'SAL-MAT-2026-000007' }]);
        });
    });

    it.each(['material', 'consumable'])('lista y exporta exclusivamente salidas del contexto %s', async inventoryResource => {
        const response = await request(app).get(issuePath(inventoryResource))
            .query({ departmentId: ids.department }).expect(200);
        expect(response.body.data.map(row => row.id)).toEqual([issues[inventoryResource].id]);
        expect(response.body.recordsTotal).toBe(1);
        expect(response.body.data[0]).not.toHaveProperty('details');
        const detail = await request(app).get(`${issuePath(inventoryResource)}/${issues[inventoryResource].id}`).expect(200);
        expect(detail.body.goodsIssue.details).toHaveLength(1);
        const other = inventoryResource === 'material' ? 'consumable' : 'material';
        await request(app).get(`${issuePath(inventoryResource)}/${issues[other].id}`).expect(404);
        const rows = await Array.fromAsync(reportFinders[inventoryResource]({
            departmentId: ids.department, accesses: [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN }]
        }));
        expect(rows).toHaveLength(1);
        expect(rows[0].referenceNumber).toBe(issues[inventoryResource].referenceNumber);
    });

    it.each(['material', 'consumable'])('el reporte de salidas de %s conserva el nombre histórico al renombrar el artículo', async resource => {
        const original = await prisma.material.findUniqueOrThrow({ where: { id: ids[resource] } });
        const stored = await prisma.goodsIssueDetail.findFirstOrThrow({ where: { goodsIssueId: issues[resource].id } });
        const name = `Nombre vigente ${resource} ${suffix}`;
        try {
            await prisma.material.update({ where: { id: ids[resource] }, data: { name } });
            const rows = await Array.fromAsync(reportFinders[resource]({ departmentId: ids.department, accesses: [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN }] }));
            expect(rows[0]).toMatchObject({ materialName: stored.materialName, requestedQuantity: 2 });
            const detail = await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: stored.id } });
            expect(detail.materialName).toBe(stored.materialName);
        } finally {
            await prisma.material.update({ where: { id: ids[resource] }, data: { name: original.name } });
        }
    });

    it('conserva los nombres originales al editar una salida pendiente y usa los vigentes en un alta', async () => {
        const payload = { ...header(), details: [detail('material')] };
        const path = issuePath('material');
        const saved = (await request(app).post(path).send(payload).expect(200)).body.goodsIssue;
        const original = saved.details[0];
        const supplier = await prisma.supplier.findUniqueOrThrow({ where: { id: ids.supplier } });
        const currentNames = { materialName: `Nuevo artículo ${suffix}`, supplierName: `Nuevo proveedor ${suffix}` };
        try {
            await prisma.material.update({ where: { id: ids.material }, data: { name: currentNames.materialName } });
            await prisma.supplier.update({ where: { id: ids.supplier }, data: { tradeName: currentNames.supplierName } });
            const edited = await request(app).patch(`${path}/${saved.id}`).send({
                ...payload, details: [{ ...detail('material'), quantity: 3 }]
            }).expect(200);
            expect(edited.body.goodsIssue.details[0]).toMatchObject({
                materialName: original.materialName, supplierName: original.supplierName, quantity: '3'
            });
            const next = await request(app).post(path).send(payload).expect(200);
            expect(next.body.goodsIssue.details[0]).toMatchObject(currentNames);
            await prisma.goodsIssueDetail.deleteMany({ where: { goodsIssueId: { in: [saved.id, next.body.goodsIssue.id] } } });
            await prisma.goodsIssue.deleteMany({ where: { id: { in: [saved.id, next.body.goodsIssue.id] } } });
        } finally {
            await prisma.material.update({ where: { id: ids.material }, data: { name: original.materialName } });
            await prisma.supplier.update({ where: { id: ids.supplier }, data: { tradeName: supplier.tradeName } });
        }
    });

    it('fija el contexto desde la ruta e ignora intentos de cambiarlo por query', async () => {
        const response = await request(app).get(issuePath('material'))
            .query({ departmentId: ids.department, inventoryResource: 'consumable', type: 'CONSUMABLE' }).expect(200);
        expect(response.body.data.map(row => row.id)).toEqual([issues.material.id]);
        expect(response.body.data[0].type).toBe('MATERIAL');
    });

    it.each(['material', 'consumable'])('rechaza altas mixtas en %s sin persistencia parcial', async inventoryResource => {
        const count = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
        const response = await request(app).post(issuePath(inventoryResource))
            .send({ ...header(), details: [detail('material'), detail('consumable')] }).expect(404);
        expect(response.body.code).toBe('MATERIAL_NOT_FOUND');
        expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(count);
    });

    it.each(['material', 'consumable'])('bloquea edición, encabezado, surtido y devolución cruzados desde %s', async inventoryResource => {
        const other = inventoryResource === 'material' ? 'consumable' : 'material';
        const issue = issues[other];
        const before = await prisma.goodsIssue.findUnique({ where: { id: issue.id }, include: { details: true } });
        const stockBefore = await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } });
        for (const [path, body] of [
            ['', { ...header(), details: [detail(inventoryResource)] }],
            ['/header', header()],
            ['/details', { details: [{ id: issue.details[0].id, isSupplied: true, projectConvertedQuantity: 2 }] }],
            [`/details/${issue.details[0].id}/returns`, { returnQuantity: 1 }]
        ]) {
            await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}${path}`).send(body).expect(404);
        }
        expect(await prisma.goodsIssue.findUnique({ where: { id: issue.id }, include: { details: true } })).toEqual(before);
        expect(await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } })).toEqual(stockBefore);
        expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: issue.id } })).toBe(0);
        expect(await prisma.goodsIssueReturn.count({ where: { goodsIssueId: issue.id } })).toBe(0);
    });

    it.each(['material', 'consumable'])('rechaza reemplazar detalles de %s por el otro tipo', async inventoryResource => {
        const issue = issues[inventoryResource];
        const other = inventoryResource === 'material' ? 'consumable' : 'material';
        const before = await prisma.goodsIssueDetail.findMany({ where: { goodsIssueId: issue.id } });
        await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}`)
            .send({ ...header(), details: [detail(other)] }).expect(404);
        expect(await prisma.goodsIssueDetail.findMany({ where: { goodsIssueId: issue.id } })).toEqual(before);
    });

    it.each(['material', 'consumable'])('permite editar, surtir y devolver dentro de %s', async inventoryResource => {
        const created = await createIssue(inventoryResource).expect(200);
        const issue = created.body.goodsIssue;
        const beforeCounters = await prisma.referenceNumberCounter.findMany({
            where: { prefix: { in: ['SMA', 'SCO'] } }, orderBy: [{ prefix: 'asc' }, { year: 'asc' }]
        });
        const edited = await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}`)
            .send({ ...header(), observations: 'Editada en su contexto', details: [detail(inventoryResource)] }).expect(200);
        const detailId = edited.body.goodsIssue.details[0].id;
        await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}/header`)
            .send({ ...header(), observations: 'Encabezado actualizado' }).expect(200);
        await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}/details`)
            .send({ details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 2 }] }).expect(200);
        const offerWhere = { supplierId_materialId: { materialId: ids[inventoryResource], supplierId: ids.supplier } };
        expect(Number((await prisma.supplierMaterial.findUnique({ where: offerWhere })).currentStock)).toBe(8);
        await request(app).patch(`${issuePath(inventoryResource)}/${issue.id}/details/${detailId}/returns`)
            .send({ returnQuantity: 1 }).expect(200);
        expect(Number((await prisma.supplierMaterial.findUnique({ where: offerWhere })).currentStock)).toBe(9);
        const persisted = await prisma.goodsIssueDetail.findUnique({ where: { id: detailId } });
        expect(Number(persisted.suppliedQuantity)).toBe(2);
        expect(Number(persisted.returnedQuantity)).toBe(1);
        expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: issue.id } })).toBe(2);
        expect((await prisma.goodsIssue.findUnique({ where: { id: issue.id } })).referenceNumber).toBe(issue.referenceNumber);
        expect(await prisma.referenceNumberCounter.findMany({
            where: { prefix: { in: ['SMA', 'SCO'] } }, orderBy: [{ prefix: 'asc' }, { year: 'asc' }]
        })).toEqual(beforeCounters);
    });
    it.each(['KILOGRAMOS', 'METRO LINEAL'])('solicita y surte fracciones de %s descontando exactamente la cantidad entregada', async name => {
        const where = { supplierId_materialId: { materialId: ids.consumable, supplierId: ids.supplier } };
        const original = await prisma.material.findUniqueOrThrow({ where: { id: ids.consumable }, select: { presentationId: true, base: true, height: true } });
        const presentation = await prisma.presentation.findUniqueOrThrow({ where: { name } });
        try {
            await prisma.material.update({ where: { id: ids.consumable }, data: { presentationId: presentation.id, base: 1, height: 1 } });
            const before = await prisma.supplierMaterial.findUniqueOrThrow({ where });
            const created = await request(app).post(issuePath('consumable')).send({ ...header(), details: [{ ...detail('consumable'), quantity: 0.75 }] }).expect(200);
            const issue = created.body.goodsIssue;
            const line = issue.details[0];
            expect(Number(line.convertedQuantity)).toBe(0.75);
            expect(await prisma.supplierMaterial.findUniqueOrThrow({ where })).toEqual(before);
            for (const [quantityToSupply, expectedSuppliedQuantity] of [[0.25, 0], [0.5, 0.25]]) {
                await request(app).patch(`${issuePath('consumable')}/${issue.id}/details`).send({
                    details: [{ id: line.id, isSupplied: true, projectConvertedQuantity: 0.75, quantityToSupply, expectedSuppliedQuantity }]
                }).expect(200);
                const supplied = quantityToSupply + expectedSuppliedQuantity;
                const stock = await prisma.supplierMaterial.findUniqueOrThrow({ where });
                expect(Number(stock.currentStock)).toBe(Number(before.currentStock) - supplied);
                expect(Number(stock.convertedQuantity)).toBe(Number(before.convertedQuantity) - supplied);
            }
            const saved = await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: line.id } });
            expect(Number(saved.suppliedQuantity)).toBe(0.75);
            expect(saved.isSupplied).toBe(true);
        } finally {
            await prisma.material.update({ where: { id: ids.consumable }, data: original });
        }
    });

    it.each(['material', 'consumable'])('surte %s por entregas, conserva diferencias negativas y evita duplicados concurrentes', async resource => {
        const created = await createIssue(resource).expect(200);
        const issue = created.body.goodsIssue;
        const line = issue.details[0];
        const endpoint = `${issuePath(resource)}/${issue.id}/details`;
        const where = { supplierId_materialId: { materialId: ids[resource], supplierId: ids.supplier } };
        const initialStock = Number((await prisma.supplierMaterial.findUnique({ where })).currentStock);
        const projectQuantity = Number(line.convertedQuantity) + 1;
        const supply = (quantityToSupply, expectedSuppliedQuantity) => request(app).patch(endpoint).send({
            details: [{ id: line.id, isSupplied: true, projectConvertedQuantity: projectQuantity,
                quantityToSupply, expectedSuppliedQuantity }]
        });

        const first = await supply(0.5, 0).expect(200);
        expect(first.body.goodsIssue.fulfillmentStatus.name).toBe('Surtido parcial');
        let persisted = await prisma.goodsIssueDetail.findUnique({ where: { id: line.id } });
        expect(Number(persisted.suppliedQuantity)).toBe(0.5);
        expect(persisted.isSupplied).toBe(false);
        expect(Number(persisted.projectConvertedQuantity)).toBe(projectQuantity);
        expect(Number(persisted.convertedQuantityDifference)).toBe(-1);
        expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(initialStock - 0.5);

        expect((await supply(0.5, 0).expect(409)).body.code).toBe('RECORD_VERSION_CONFLICT');
        expect((await supply(2, 0.5).expect(409)).body.code).toBe('ISSUE_SUPPLY_QUANTITY_CONFLICT');
        expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: issue.id } })).toBe(1);

        const concurrent = await Promise.all([supply(0.5, 0.5), supply(0.5, 0.5)]);
        expect(concurrent.map(response => response.status).sort()).toEqual([200, 409]);
        persisted = await prisma.goodsIssueDetail.findUnique({ where: { id: line.id } });
        expect(Number(persisted.suppliedQuantity)).toBe(1);
        expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(initialStock - 1);

        const completed = await supply(1, 1).expect(200);
        expect(completed.body.goodsIssue.fulfillmentStatus.name).toBe('Surtido');
        persisted = await prisma.goodsIssueDetail.findUnique({ where: { id: line.id } });
        expect(persisted.isSupplied).toBe(true);
        expect(Number(persisted.suppliedQuantity)).toBe(2);
        expect(Number(persisted.projectConvertedQuantity)).toBe(projectQuantity);
        expect(Number(persisted.convertedQuantityDifference)).toBe(-1);
        expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(initialStock - 2);
        expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: issue.id } })).toBe(3);
    });

    it.each(['material', 'consumable'])('fija el costo de cada surtido de %s y limita las devoluciones por origen', async resource => {
        const where = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
        const original = await prisma.supplierMaterial.findUniqueOrThrow({ where });
        try {
            const created = await createIssue(resource).expect(200);
            const { id, details: [line] } = created.body.goodsIssue;
            const endpoint = `${issuePath(resource)}/${id}/details`;
            const supply = expectedSuppliedQuantity => request(app).patch(endpoint).send({
                details: [{ id: line.id, isSupplied: true, projectConvertedQuantity: 2, quantityToSupply: 1, expectedSuppliedQuantity }]
            });
            const returnLine = payload => request(app).patch(`${endpoint}/${line.id}/returns`).send(payload);
            await prisma.supplierMaterial.update({ where, data: { maxUnitCost: '12.123456' } });
            await supply(0).expect(200);
            await prisma.supplierMaterial.update({ where, data: { maxUnitCost: 36 } });
            await supply(1).expect(200);
            const supplied = await prisma.movementDetail.findMany({ where: { goodsIssueDetailId: line.id }, include: { cost: true } });
            const first = supplied.find(row => row.cost.unitCost.toString() === '12.123456');
            const second = supplied.find(row => row.cost.unitCost.toString() === '36');
            expect(first).toBeDefined();
            expect(second).toBeDefined();

            const invalidSource = await returnLine({ returnQuantity: 1, sourceMovementDetailId: 'no-válido' }).expect(400);
            expect(invalidSource.body.errors.sourceMovementDetailId.code).toBe('ISSUE_RETURN_COST_SOURCE_INVALID');
            const conflict = await returnLine({ returnQuantity: 1 }).expect(409);
            expect(conflict.body.code).toBe('ISSUE_RETURN_COST_SOURCE_REQUIRED');
            expect(conflict.body.meta.sources).toEqual(expect.arrayContaining([
                { id: first.id, date: expect.any(String), quantity: 1 },
                { id: second.id, date: expect.any(String), quantity: 1 }
            ]));
            expect(await prisma.goodsIssueReturn.count({ where: { goodsIssueId: id } })).toBe(0);
            const returns = await Promise.all([
                returnLine({ returnQuantity: 1, sourceMovementDetailId: first.id.toUpperCase() }),
                returnLine({ returnQuantity: 1, sourceMovementDetailId: first.id })
            ]);
            expect(returns.map(result => result.status).sort()).toEqual([200, 409]);
            await returnLine({ returnQuantity: 1 }).expect(200);
            const returned = await prisma.movementDetail.findMany({
                where: { goodsIssueDetailId: line.id, movement: { type: 'ENTRY' } },
                select: { cost: true, returnAllocations: { include: { sourceCost: true } } }
            });
            expect(returned).toHaveLength(2);
            expect(returned.map(row => row.cost)).toEqual([null, null]);
            expect(returned.map(row => row.returnAllocations.map(allocation => [
                allocation.sourceMovementDetailId, allocation.quantity.toString(), allocation.sourceCost.unitCost.toString()
            ]))).toEqual(expect.arrayContaining([[[first.id, '1', '12.123456']], [[second.id, '1', '36']]]));
            expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(Number(original.currentStock));
        } finally {
            await prisma.supplierMaterial.update({ where, data: { maxUnitCost: original.maxUnitCost } });
        }
    });

    it('reparte una devolución entre surtidos del mismo costo con cantidades decimales', async () => {
        const { body } = await createIssue('material').expect(200);
        const { id, details: [line] } = body.goodsIssue;
        const endpoint = `${issuePath('material')}/${id}/details`;
        for (const [quantityToSupply, expectedSuppliedQuantity] of [[0.75, 0], [1.25, 0.75]]) {
            await request(app).patch(endpoint).send({ details: [{
                id: line.id, isSupplied: true, projectConvertedQuantity: 2, quantityToSupply, expectedSuppliedQuantity
            }] }).expect(200);
        }
        await request(app).patch(`${endpoint}/${line.id}/returns`).send({ returnQuantity: 2 }).expect(200);
        const returned = await prisma.movementDetail.findFirstOrThrow({
            where: { goodsIssueDetailId: line.id, movement: { type: 'ENTRY' } },
            include: { cost: true, returnAllocations: { include: { sourceCost: true } } }
        });
        expect(returned.cost).toBeNull();
        expect(returned.returnAllocations.map(allocation => allocation.quantity.toString()).sort()).toEqual(['0.75', '1.25']);
        expect(new Set(returned.returnAllocations.map(allocation => allocation.sourceCost.unitCost.toString())).size).toBe(1);
    });

    it('genera consecutivos independientes por tipo incluso con altas concurrentes', async () => {
        const before = { material: await getIssueCounter('SMA'), consumable: await getIssueCounter('SCO') };
        const resources = ['material', 'consumable', 'material', 'consumable', 'material', 'consumable'];
        const results = await Promise.all(resources.map(resource => createIssue(resource).expect(200)));
        const folios = results.map(result => result.body.goodsIssue.referenceNumber);
        expect(new Set(folios).size).toBe(6);
        for (const [resource, prefix] of [['material', 'SMA'], ['consumable', 'SCO']]) {
            const emitted = results.filter((_result, index) => resources[index] === resource)
                .map(result => Number(result.body.goodsIssue.referenceNumber.split('-').at(-1))).sort((a, b) => a - b);
            expect(emitted).toEqual([before[resource].counter + 1, before[resource].counter + 2, before[resource].counter + 3]);
            expect((await getIssueCounter(prefix)).counter).toBe(before[resource].counter + 3);
        }
    });

    it.each(['material', 'consumable'])('PIEZA en %s protege solicitud, surtido y devolución con la presentación persistida', async resource => {
        await withPiecePresentation({ prisma, model: 'material', id: ids[resource] }, async () => {
            const where = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
            await prisma.supplierMaterial.update({ where, data: { currentStock: 10, convertedQuantity: 10, maxUnitCost: 10, isActive: true } });
            const beforeCount = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
            const invalid = await request(app).post(issuePath(resource)).send({ ...header(), details: [{ ...detail(resource), quantity: 1.5, presentation: { name: 'ROLLO' } }] }).expect(409);
            expect(invalid.body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
            expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(beforeCount);
            const created = (await createIssue(resource).expect(200)).body.goodsIssue;
            const line = created.details[0];
            const supply = quantityToSupply => request(app).patch(`${issuePath(resource)}/${created.id}/details`).send({ details: [{ id: line.id, isSupplied: true, quantityToSupply, expectedSuppliedQuantity: 0, projectConvertedQuantity: 2 }] });
            const rejectedSupply = await supply(0.5).expect(409);
            expect(rejectedSupply.body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
            expect(Number((await prisma.goodsIssueDetail.findUnique({ where: { id: line.id } })).suppliedQuantity)).toBe(0);
            expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(10);
            expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: created.id } })).toBe(0);
            await supply(2).expect(200);
            const returning = returnQuantity => request(app).patch(`${issuePath(resource)}/${created.id}/details/${line.id}/returns`).send({ returnQuantity });
            const rejectedReturn = await returning(0.5).expect(409);
            expect(rejectedReturn.body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
            expect(Number((await prisma.goodsIssueDetail.findUnique({ where: { id: line.id } })).returnedQuantity)).toBe(0);
            expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(8);
            expect(await prisma.goodsIssueReturn.count({ where: { goodsIssueId: created.id } })).toBe(0);
            const returned = (await returning(1).expect(200)).body.goodsIssueReturn;
            expect(Number(returned.currentTotalReturnedQuantity)).toBe(0);
            expect(Number(returned.newTotalReturnedQuantity)).toBe(1);
            expect(returned.detail.id).toBe(line.id);
            expect(returned).not.toHaveProperty('returnQuantity');
            await returning(1).expect(200);
            const saved = await prisma.goodsIssue.findUnique({ where: { id: created.id }, include: { fulfillmentStatus: true, details: true } });
            expect(saved.fulfillmentStatus.name).toBe('Surtido');
            expect(Number(saved.details[0].returnedQuantity)).toBe(2);
            expect(Number((await prisma.supplierMaterial.findUnique({ where })).currentStock)).toBe(10);
        });
    });

    it.each(['material', 'consumable'])('devuelve una partida de %s antes de completar el surtido', async resource => {
        const issue = (await createIssue(resource).expect(200)).body.goodsIssue;
        const endpoint = `${issuePath(resource)}/${issue.id}/details`;
        const detailId = issue.details[0].id;
        const supply = expectedSuppliedQuantity => request(app).patch(endpoint).send({
            details: [{ id: detailId, isSupplied: true, quantityToSupply: 1, expectedSuppliedQuantity,
                projectConvertedQuantity: 2 }]
        });
        const listRow = async () => (await request(app).get(issuePath(resource))
            .query({ search: issue.referenceNumber }).expect(200)).body.data.find(row => row.id === issue.id);
        expect(await listRow()).toMatchObject({ returnCondition: 'Sin devolución' });
        await supply(0).expect(200);
        await request(app).patch(`${endpoint}/${detailId}/returns`).send({ returnQuantity: 1 }).expect(200);
        expect(await listRow()).toMatchObject({
            fulfillmentStatus: { name: 'Surtido parcial' }, returnCondition: 'Devolución total'
        });
        const partial = await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: detailId } });
        expect([Number(partial.quantity), Number(partial.suppliedQuantity), Number(partial.returnedQuantity)])
            .toEqual([2, 1, 1]);
        await supply(1).expect(200);
        expect(await listRow()).toMatchObject({
            fulfillmentStatus: { name: 'Surtido' }, returnCondition: 'Devolución parcial'
        });
        await request(app).patch(`${endpoint}/${detailId}/returns`).send({ returnQuantity: 1 }).expect(200);
    });

    it.each(['material', 'consumable'])('revierte el contador de %s cuando falla la escritura posterior del documento', async resource => {
        const prefix = resource === 'material' ? 'SMA' : 'SCO';
        const beforeCounter = await getIssueCounter(prefix);
        const beforeIssues = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
        const beforeStock = await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } });

        await request(app).post(issuePath(resource))
            .send({ ...header(), projectNumber: 'PROJECT-NUMBER-TOO-LONG', details: [detail(resource)] }).expect(500);

        expect(await getIssueCounter(prefix)).toEqual(beforeCounter);
        expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(beforeIssues);
        expect(await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } })).toEqual(beforeStock);
    });

    it.each(['material', 'consumable'])('registra y surte %s en una transacción o revierte todo si falta stock', async resource => {
        sessionAccesses = resource === 'material' ? [{ roleKey: ROLE_KEYS.COORDINATOR, departmentKey: DEPARTMENT_KEYS.WAREHOUSE_AND_SUPPLY }] : [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
        const where = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
        const before = await prisma.supplierMaterial.findUniqueOrThrow({ where });
        try {
            await prisma.supplierMaterial.update({ where, data: { currentStock: 5 } });
            const payload = { ...header(), details: [{ ...detail(resource), projectConvertedQuantity: 1.25 }] };
            {
                const pending = await request(app).post(issuePath(resource)).send({ ...payload, supplyImmediately: false }).expect(200);
                const savedPending = await prisma.goodsIssue.findUniqueOrThrow({ where: { id: pending.body.goodsIssue.id }, include: { fulfillmentStatus: true, details: true } });
                expect(savedPending.fulfillmentStatus.name).toBe('Pendiente');
                expect(savedPending.details[0].projectConvertedQuantity).toBeNull();
                expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(5);
            }
            const requestedSupply = resource === 'consumable' ? { supplyImmediately: true } : {};
            const created = await request(app).post(issuePath(resource)).send({ ...payload, ...requestedSupply }).expect(200);
            expect(created.body.goodsIssue.fulfillmentStatus).toMatchObject({ name: 'Surtido' });
            const saved = await prisma.goodsIssue.findUniqueOrThrow({ where: { id: created.body.goodsIssue.id }, include: { details: true } });
            expect(Number(saved.details[0].suppliedQuantity)).toBe(2);
            expect(saved.details[0].isSupplied).toBe(true);
            expect(Number(saved.details[0].projectConvertedQuantity)).toBe(1.25);
            expect(Number(saved.details[0].convertedQuantityDifference)).toBe(Number(saved.details[0].convertedQuantity) - 1.25);
            expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(3);
            const movement = await prisma.inventoryMovement.findFirstOrThrow({ where: { goodsIssueId: saved.id }, include: { details: true } });
            expect(movement.type).toBe('ISSUE');
            expect(Number(movement.details[0].quantity)).toBe(-2);
            const count = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
            const movementCount = await prisma.inventoryMovement.count();
            await request(app).post(issuePath(resource)).send({ ...payload, ...requestedSupply, details: [{ ...detail(resource), quantity: 4 }] }).expect(409);
            expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(count);
            expect(await prisma.inventoryMovement.count()).toBe(movementCount);
            expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(3);
            const detailsPath = `${issuePath(resource)}/${saved.id}/details`;
            await request(app).post(detailsPath).send({ details: [{ ...detail(resource), id: saved.details[0].id }] }).expect(400);
            const append = { details: [{ ...detail(resource), quantity: 1 }] };
            await request(app).post(detailsPath).send(append).expect(200);
            await request(app).post(detailsPath).send(append).expect(409);
            const expanded = await prisma.goodsIssue.findUniqueOrThrow({
                where: { id: saved.id }, include: { fulfillmentStatus: true, details: true }
            });
            expect(expanded.fulfillmentStatus.name).toBe('Surtido parcial');
            expect(expanded.referenceNumber).toBe(saved.referenceNumber);
            expect(expanded.details).toHaveLength(2);
            expect(expanded.details.find(row => row.id === saved.details[0].id)).toEqual(saved.details[0]);
            const pending = expanded.details.find(row => row.id !== saved.details[0].id);
            expect(Number(pending.quantity)).toBe(1);
            expect(pending.isSupplied).toBe(false);
            expect(await prisma.inventoryMovement.count()).toBe(movementCount);
            expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(3);
            await request(app).patch(detailsPath).send({
                details: [{ id: pending.id, isSupplied: true, projectConvertedQuantity: 1 }]
            }).expect(200);
            expect(Number((await prisma.supplierMaterial.findUniqueOrThrow({ where })).currentStock)).toBe(2);
        } finally {
            await prisma.supplierMaterial.update({ where, data: { currentStock: before.currentStock } });
            sessionAccesses = undefined;
        }
    });

    it.each(['material', 'consumable'])('edita %s sin reescribir entregas y recalcula el surtido al quitar pendientes', async resource => {
        const stockWhere = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
        const before = await prisma.supplierMaterial.findUniqueOrThrow({ where: stockWhere });
        sessionAccesses = [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
        try {
            await prisma.supplierMaterial.update({ where: stockWhere, data: { currentStock: 10 } });
            const created = (await request(app).post(issuePath(resource)).send({
                ...header(), supplyImmediately: true, details: [detail(resource)]
            }).expect(200)).body.goodsIssue;
            const path = `${issuePath(resource)}/${created.id}`;
            const read = async () => (await request(app).get(path).expect(200)).body.goodsIssue;
            const deliveredId = created.details[0].id;
            const original = await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: deliveredId } });
            const payload = {
                ...header(), observations: 'Edición con partidas nuevas', expectedUpdatedAt: created.updatedAt,
                removedDetailIds: [], details: [detail(resource), detail(resource)]
            };

            await request(app).patch(path).send({ ...payload, expectedUpdatedAt: undefined }).expect(400);
            await request(app).patch(path).send({ ...payload, removedDetailIds: [deliveredId] }).expect(409);
            const edited = await request(app).patch(path).send(payload);
            expect(edited.status, JSON.stringify(edited.body)).toBe(200);
            const stale = await request(app).patch(path).send(payload).expect(409);
            expect(stale.body.code).toBe('RECORD_VERSION_CONFLICT');

            const expanded = await read();
            expect(expanded).toMatchObject({ referenceNumber: created.referenceNumber,
                observations: 'Edición con partidas nuevas', fulfillmentStatus: { name: 'Surtido parcial' } });
            expect(expanded.details).toHaveLength(3);

            const pendingDetails = expanded.details.filter(row => row.id !== deliveredId);
            const movementCount = await prisma.inventoryMovement.count({ where: { goodsIssueId: created.id } });
            const stock = await prisma.supplierMaterial.findUniqueOrThrow({ where: stockWhere });
            const remove = removedDetailIds => request(app).patch(path).send({
                ...header(), observations: 'Edición de pendientes', expectedUpdatedAt: expanded.updatedAt,
                details: [], removedDetailIds
            });
            await remove([randomUUID()]).expect(409);
            await remove(pendingDetails.map(({ id }) => id)).expect(200);

            const completed = await read();
            expect(completed.fulfillmentStatus.name).toBe('Surtido');
            expect(completed.details.map(row => row.id)).toEqual([deliveredId]);
            expect(await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: deliveredId } })).toEqual(original);
            expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: created.id } })).toBe(movementCount);
            expect(await prisma.supplierMaterial.findUniqueOrThrow({ where: stockWhere })).toEqual(stock);

            await request(app).patch(path).send({
                ...payload, expectedUpdatedAt: completed.updatedAt
            }).expect(200);
            const reopened = await read();
            const [partialLine, pendingLine] = reopened.details.filter(row => row.id !== deliveredId);
            await request(app).patch(`${path}/details`).send({ details: [{
                id: partialLine.id, isSupplied: true, quantityToSupply: 1, expectedSuppliedQuantity: 0, projectConvertedQuantity: 1
            }] }).expect(200);
            const partialIssue = await read();
            const afterSupply = removedDetailIds => request(app).patch(path).send({
                ...header(), expectedUpdatedAt: partialIssue.updatedAt, details: [], removedDetailIds
            });
            await afterSupply([partialLine.id, pendingLine.id]).expect(409);
            await afterSupply([pendingLine.id]).expect(200);
            expect((await read()).fulfillmentStatus.name).toBe('Surtido parcial');

            const unsupplied = (await createIssue(resource).expect(200)).body.goodsIssue;
            await request(app).patch(`${issuePath(resource)}/${unsupplied.id}`).send({
                ...header(), expectedUpdatedAt: unsupplied.updatedAt, details: [], removedDetailIds: [unsupplied.details[0].id]
            }).expect(409);
        } finally {
            await prisma.supplierMaterial.update({ where: stockWhere, data: { currentStock: before.currentStock } });
            sessionAccesses = undefined;
        }
    });

    it('bloquea reclasificar una salida abierta y conserva su partida histórica después de surtir', async () => {
        const name = `IT GI Reclasificación ${suffix}`;
        rollNames.push(name);
        const material = await prisma.material.create({ data: {
            name, type: 'MATERIAL', presentationId: ids.presentation, unitMeasureId: ids.unit
        } });
        const offer = await prisma.supplierMaterial.create({ data: {
            materialId: material.id, supplierId: ids.supplier, currentStock: 5, convertedQuantity: 5, maxUnitCost: 10
        } });
        const { updateMaterialCatalogEntry } = await import('../../../src/services/warehouse/materials/materialCatalogService.js');
        const input = { name, type: 'CONSUMABLE', expectedVersion: material.version };
        const { body: { goodsIssue } } = await request(app).post(issuePath('material')).send({
            ...header(), details: [{ ...detail('material'), materialId: material.id }]
        }).expect(200);
        const detailId = goodsIssue.details[0].id;
        await expect(updateMaterialCatalogEntry(material.id, input)).rejects.toMatchObject({
            code: 'MATERIAL_RECLASSIFICATION_PENDING'
        });
        await request(app).patch(`${issuePath('material')}/${goodsIssue.id}/details`)
            .send({ details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 2 }] }).expect(200);
        expect(await updateMaterialCatalogEntry(material.id, input)).toMatchObject({ type: 'CONSUMABLE' });
        const saved = await prisma.goodsIssueDetail.findUniqueOrThrow({ where: { id: detailId } });
        expect(saved.materialType).toBe('MATERIAL');
        expect((await prisma.supplierMaterial.findUniqueOrThrow({ where: { id: offer.id } })).currentStock.toNumber()).toBe(3);
        await request(app).get(`${issuePath('material')}/${goodsIssue.id}`).expect(200);
    });

    it('usa el proveedor como solicitante, conserva el contacto histórico y filtra por artículo', async () => {
        const provider = await prisma.issueExternalProvider.create({ data: {
            name: `Taller ${suffix}`, departmentId: ids.department, contacts: { create: { fullName: `Contacto ${suffix}` } }
        }, include: { contacts: true } });
        externalProviderIds.push(provider.id);
        const unrelated = await prisma.issueExternalProvider.create({ data: { name: `Otro taller ${suffix}` } });
        externalProviderIds.push(unrelated.id);
        const contact = provider.contacts[0];
        const { requesterId: _requester, ...issueHeader } = header();
        const input = { ...issueHeader, externalIssueProviderId: provider.id, details: [detail('material')], supplyImmediately: false };
        sessionAccesses = [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
        try {
            await request(app).post(issuePath('material')).send({ ...input, externalIssueProviderId: unrelated.id }).expect(400);
            const { body: { goodsIssue } } = await request(app).post(issuePath('material')).send(input).expect(200);
            const where = { id: goodsIssue.id };
            expect(await prisma.goodsIssue.findUniqueOrThrow({ where })).toMatchObject({
                externalIssueProviderId: provider.id, externalIssueContactId: null, requesterId: null,
                requesterName: provider.name, departmentId: ids.department
            });
            // Un documento anterior a la migración conserva el nombre de su contacto.
            await prisma.goodsIssue.update({ where, data: { externalIssueContactId: contact.id, requesterName: contact.fullName } });
            await request(app).patch(`${issuePath('material')}/${goodsIssue.id}/header`).send({
                ...issueHeader, externalIssueProviderId: provider.id, observations: 'Conserva el solicitante histórico'
            }).expect(200);
            expect(await prisma.goodsIssue.findUniqueOrThrow({ where })).toMatchObject({
                externalIssueContactId: contact.id, requesterName: contact.fullName
            });
            const reportRows = await Array.fromAsync(reportFinders.material({
                departmentId: ids.department, accesses: sessionAccesses
            }));
            expect(reportRows).toContainEqual(expect.objectContaining({
                referenceNumber: goodsIssue.referenceNumber,
                departmentName: goodsIssue.departmentName,
                requesterName: provider.name
            }));
            const matching = await request(app).get(issuePath('material')).query({ itemId: ids.material }).expect(200);
            expect(JSON.stringify(matching.body)).toContain(goodsIssue.id);
            const different = await request(app).get(issuePath('material')).query({ itemId: ids.consumable }).expect(200);
            expect(JSON.stringify(different.body)).not.toContain(goodsIssue.id);
            await request(app).get(issuePath('material')).query({ itemId: 'inválido' }).expect(400);
            await request(app).patch(`${issuePath('material')}/${goodsIssue.id}/header`).send(header()).expect(200);
            expect(await prisma.goodsIssue.findUniqueOrThrow({ where })).toMatchObject({
                externalIssueProviderId: null, requesterId: ids.requester
            });
        } finally { sessionAccesses = undefined; }
    });

    it('rechaza surtir desde un área operativa aunque manipule el alta', async () => {
        const count = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
        const before = await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } });
        sessionAccesses = [{ roleKey: ROLE_KEYS.AUXILIARY, departmentKey: DEPARTMENT_KEYS.SALES, departmentId: ids.department }];
        try {
            const response = await request(app).post(issuePath('material')).send({ ...header(), supplyImmediately: true, details: [detail('material')] }).expect(403);
            expect(response.body.code).toBe('FORBIDDEN');
            expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(count);
            expect(await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier } })).toEqual(before);
        } finally { sessionAccesses = undefined; }
    });

    it('ingresa a Mermas un sobrante medido y recibe una tira devuelta con sus propias medidas', async () => {
        const name = `IT GI Corte ${suffix}`;
        const origin = await createRoll({ name });
        const existingRemainder = await createRoll({ name, height: 32 });
        const { body: { goodsIssue } } = await requestCuts(origin.id, [5, 5, 8]).expect(200);
        expect(goodsIssue.details.map(row => Number(row.quantity)).sort()).toEqual([5, 5, 8]);
        expect(Number((await stockOf(origin.id)).currentStock)).toBe(1);
        expect(await prisma.waste.count({ where: { sourceMaterialId: origin.id } })).toBe(0);

        const { body: { goodsIssue: fulfilled } } = await supplyCuts(goodsIssue).expect(200);
        expect(new Set(fulfilled.details.map(row => row.rollCutId)).size).toBe(1);
        const cutId = fulfilled.details[0].rollCutId;
        expect(cutId).toBeTruthy();
        const cut = await prisma.goodsIssueRollCut.findUnique({
            where: { id: cutId }, include: { sourceMovementDetail: true, wasteRemainder: { include: {
                wasteStockEntry: { include: { waste: true, movement: { include: { details: { include: { cost: true } } } } } }
            } } }
        });
        expect(Number(cut.sourceMovementDetail.quantity)).toBe(-1);
        expect(cut.remainderMovementDetailId).toBeNull();
        const { wasteStockEntry: entry } = cut.wasteRemainder;
        expect(entry).toMatchObject({
            createdById: ids.user, referenceNumber: expect.stringMatching(/^EME-/),
            observations: expect.stringContaining(goodsIssue.referenceNumber),
            waste: { name: origin.name, sourceMaterialId: origin.id, supplierId: ids.supplier, weightKg: null }
        });
        expect(['base', 'height', 'currentStock', 'convertedQuantity', 'maxUnitCost']
            .map(field => Number(entry.waste[field]))).toEqual([2, 32, 1, 64, 10]);
        expect(entry.movement.type).toBe('ENTRY');
        expect(Number(entry.movement.details[0].cost.unitCost)).toBe(10);
        expect(Number((await stockOf(origin.id)).currentStock)).toBe(0);
        expect(Number((await stockOf(existingRemainder.id)).convertedQuantity)).toBe(64);
        expect(Number((await prisma.material.findUnique({ where: { id: origin.id } })).height)).toBe(50);
        await supplyCuts(goodsIssue).expect(409);
        expect(await prisma.waste.count({ where: { sourceMaterialId: origin.id } })).toBe(1);

        const strip = fulfilled.details.find(row => Number(row.quantity) === 5);
        const returnPath = `${issuePath('material')}/${goodsIssue.id}/details/${strip.id}/returns`;
        await request(app).patch(returnPath).send({ returnQuantity: 2 }).expect(409);
        await request(app).patch(returnPath).send({ returnQuantity: 5 }).expect(200);
        const returned = await prisma.material.findFirst({ where: { name, height: 5 } });
        expect(Number((await stockOf(returned.id)).convertedQuantity)).toBe(10);
        expect(Number((await stockOf(origin.id)).currentStock)).toBe(0);
    });

    it('revierte un corte excedido y descuenta sólo una vez ante surtidos concurrentes', async () => {
        const origin = await createRoll({ name: `IT GI Exacto ${suffix}` });
        sessionAccesses = [{ roleKey: ROLE_KEYS.COORDINATOR, departmentKey: DEPARTMENT_KEYS.WAREHOUSE_AND_SUPPLY }];
        try {
            const countBefore = await prisma.goodsIssue.count({ where: { departmentId: ids.department } });
            await requestCuts(origin.id, [49, 2]).expect(409);
            expect(await prisma.goodsIssue.count({ where: { departmentId: ids.department } })).toBe(countBefore);
        } finally {
            sessionAccesses = undefined;
        }
        const first = (await requestCuts(origin.id, [30, 20]).expect(200)).body.goodsIssue;
        const second = (await requestCuts(origin.id, [50]).expect(200)).body.goodsIssue;
        const results = await Promise.all([supplyCuts(first), supplyCuts(second)]);
        expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(Number((await stockOf(origin.id)).currentStock)).toBe(0);
        expect(await prisma.goodsIssueRollCut.count({
            where: { sourceMovementDetail: { materialId: origin.id }, remainderMovementDetailId: null }
        })).toBe(1);
        expect(await prisma.material.count({ where: { name: origin.name } })).toBe(1);
        expect(await prisma.waste.count({ where: { sourceMaterialId: origin.id } })).toBe(0);
    });

    it('surte varios rollos de la misma identidad en grupos independientes', async () => {
        const name = `IT GI Varios rollos ${suffix}`;
        const origin = await createRoll({ name, stock: 2 });
        sessionAccesses = [{ roleKey: ROLE_KEYS.COORDINATOR, departmentKey: DEPARTMENT_KEYS.WAREHOUSE_AND_SUPPLY }];
        try {
            const { body: { goodsIssue } } = await request(app).post(issuePath('material')).send({
                ...header(),
                details: [[20, 1], [10, 1], [30, 2]].map(([quantity, rollGroup]) => ({
                    materialId: origin.id, supplierId: ids.supplier, quantity, rollGroup
                }))
            }).expect(200);
            expect(new Set(goodsIssue.details.map(row => row.rollCutId)).size).toBe(2);
            expect(await prisma.material.count({ where: { name, height: 20 } })).toBe(0);
            const remainders = await prisma.waste.findMany({
                where: { sourceMaterialId: origin.id, height: 20 }, include: { stockEntries: true }
            });
            expect(remainders).toHaveLength(1);
            expect(remainders[0].name).toBe(origin.name);
            expect(Number(remainders[0].currentStock)).toBe(2);
            expect(Number(remainders[0].convertedQuantity)).toBe(Number(origin.base) * 20 * 2);
            expect(remainders[0].stockEntries.map(entry => entry.materialName)).toEqual([name, name]);
            expect(new Set(remainders[0].stockEntries.map(entry => entry.referenceNumber)).size).toBe(2);
            expect(Number((await stockOf(origin.id)).currentStock)).toBe(0);
        } finally {
            sessionAccesses = undefined;
        }
    });

    it('revierte el descuento y el folio cuando falla la entrada de merma', async () => {
        const origin = await createRoll({ name: `IT GI Merma rollback ${suffix}` });
        const { body: { goodsIssue } } = await requestCuts(origin.id, [15]).expect(200);
        const beforeCounter = await getIssueCounter('EME');
        sessionUserId = randomUUID();
        try {
            await supplyCuts(goodsIssue).expect(500);
        } finally {
            sessionUserId = undefined;
        }
        expect(Number((await stockOf(origin.id)).currentStock)).toBe(1);
        expect(await prisma.waste.count({ where: { sourceMaterialId: origin.id } })).toBe(0);
        expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: goodsIssue.id } })).toBe(0);
        expect(await prisma.goodsIssueDetail.findUnique({ where: { id: goodsIssue.details[0].id } }))
            .toMatchObject({ rollCutId: null, isSupplied: false });
        expect(await getIssueCounter('EME')).toEqual(beforeCounter);
        await supplyCuts(goodsIssue).expect(200);
        expect(await prisma.waste.count({ where: { sourceMaterialId: origin.id } })).toBe(1);
    });

    it('suma existencias por artículo, descuenta por saldo, valora al máximo vigente y restituye a los proveedores de origen', async () => {
        const article = await prisma.material.create({ data: {
            name: `IT pooled ${suffix}`, type: 'CONSUMABLE', base: 2, height: 3,
            presentationId: ids.presentation, unitMeasureId: ids.unit
        } });
        extraArticles.push(article.id);
        const official = await prisma.supplier.findUniqueOrThrow({ where: { id: ids.supplier } });
        const createSupplier = async (index, isActive = true) => {
            const supplier = await prisma.supplier.create({ data: {
                codeNumber: official.codeNumber + index, code: `GIP${index}${suffix}`,
                legalName: `IT pooled legal ${index} ${suffix}`,
                tradeName: `IT pooled supplier ${index} ${suffix}`, isActive
            } });
            extraSuppliers.push(supplier.id);
            return supplier.id;
        };
        const second = await createSupplier(1);
        const withoutStock = await createSupplier(2);
        const inactiveSupplier = await createSupplier(3, false);
        const inactiveOffer = await createSupplier(4);
        const offers = await Promise.all([
            [official.id, 7, 3, true],
            [second, 4, 8, true],
            [withoutStock, 0, 12, true],
            [inactiveSupplier, 50, 99, true],
            [inactiveOffer, 20, 80, false]
        ].map(([supplierId, stock, maxUnitCost, isActive]) => prisma.supplierMaterial.create({
            data: { materialId: article.id, supplierId, currentStock: stock, convertedQuantity: stock * 6, maxUnitCost, isActive }
        })));
        const lookup = { context: 'issues', onlyInStock: true, search: article.name, length: 1 };
        const available = await request(app).get('/consumables').query(lookup).expect(200);
        expect(available.body.recordsFiltered).toBe(1);
        expect(available.body.data).toHaveLength(1);
        expect(available.body.data[0]).toMatchObject({ id: article.id, currentStock: '11', convertedQuantity: '66' });
        expect(available.body.data[0]).not.toHaveProperty('supplier');
        expect(available.body.data[0]).not.toHaveProperty('maxUnitCost');
        expect(available.body.data[0]).not.toHaveProperty('internalSku');

        try {
            sessionPermissions = [PERMISSIONS.MATERIAL_CATALOGS_MANAGE, PERMISSIONS.INVENTORY_COSTS_READ];
            for (const barcode of [article.internalSku, ...offers.map(offer => offer.internalSku)]) {
                const scanned = await request(app).get('/consumables').query({ ...lookup, barcode }).expect(200);
                expect(scanned.body.recordsFiltered).toBe(1);
                expect(scanned.body.data[0]).toMatchObject({ id: article.id, internalSku: article.internalSku, maxUnitCost: '12' });
            }
            for (const term of ['pooled', offers[0].internalSku]) {
                const results = await request(app).get('/consumables').query({
                    ...lookup, length: 10, search: term, barcode: term, barcodePrefix: true
                }).expect(200);
                expect(results.body.data.filter(row => row.id === article.id)).toHaveLength(1);
            }
            for (const supplierId of [official.id, second]) {
                const purchases = await request(app).get('/consumables')
                    .query({ catalog: true, supplierId, barcode: article.internalSku }).expect(200);
                expect(purchases.body.data).toMatchObject([{ id: article.id, internalSku: article.internalSku }]);
            }

            const { body } = await request(app).post(issuePath('consumable')).send({
                ...header(), details: [{ materialId: article.id, quantity: 9 }]
            }).expect(200);
            const { id, details: [line] } = body.goodsIssue;
            const path = `${issuePath('consumable')}/${id}`;
            expect(line).toMatchObject({ supplierId: null, maxUnitCost: '12' });
            await prisma.supplierMaterial.update({ where: { id: offers[2].id }, data: { maxUnitCost: 15.000185 } });
            const supply = (path, line, quantity) => request(app).patch(`${path}/details`).send({
                details: [{ id: line.id, isSupplied: true, projectConvertedQuantity: 54, quantityToSupply: quantity, expectedSuppliedQuantity: 0 }]
            });
            await supply(path, line, 9).expect(200);
            const movements = await prisma.movementDetail.findMany({
                where: { goodsIssueDetailId: line.id }, include: { cost: true }
            });
            expect(movements.sort((a, b) => a.quantity.comparedTo(b.quantity))
                .map(row => [row.supplierId, Number(row.quantity), Number(row.cost.unitCost)]))
                .toEqual([[official.id, -7, 15.000185], [second, -2, 15.000185]]);
            const written = await request(app).get(path).expect(200);
            expect(written.body.goodsIssue.details[0].deliveredAmount).toBe('810');

            const { body: lack } = await request(app).post(issuePath('consumable')).send({
                ...header(), details: [{ materialId: article.id, quantity: 3 }]
            }).expect(200);
            const insufficient = await supply(`${issuePath('consumable')}/${lack.goodsIssue.id}`, lack.goodsIssue.details[0], 3).expect(409);
            expect(insufficient.body.code).toBe('GOODS_ISSUE_INSUFFICIENT_STOCK');
            expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: lack.goodsIssue.id } })).toBe(0);
            expect((await prisma.goodsIssueDetail.findUniqueOrThrow({
                where: { id: lack.goodsIssue.details[0].id }
            })).suppliedQuantity).toBeNull();

            const { body: refunded } = await request(app).patch(`${path}/details/${line.id}/returns`)
                .send({ returnQuantity: 9 }).expect(200);
            const restored = await prisma.inventoryMovement.findUniqueOrThrow({
                where: { id: refunded.goodsIssueReturn.movementId },
                include: { details: { include: { returnAllocations: { include: { sourceCost: true } } } } }
            });
            expect(restored.details.sort((a, b) => b.quantity.comparedTo(a.quantity))
                .map(row => [row.supplierId, Number(row.quantity), Number(row.newStock), Number(row.returnAllocations[0].sourceCost.unitCost), row.returnAllocations.length]))
                .toEqual([[official.id, 7, 7, 15.000185, 1], [second, 2, 4, 15.000185, 1]]);
            const net = await request(app).get(path).expect(200);
            expect(net.body.goodsIssue.details[0].deliveredAmount).toBe('0');
            const rows = await Array.fromAsync(reportFinders.consumable({
                itemId: article.id, includeCosts: true, accesses: [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN }]
            }));
            expect(rows.find(row => row.referenceNumber === body.goodsIssue.referenceNumber))
                .toMatchObject({ maxUnitCost: 15.000185, projectCost: 810 });

            sessionAccesses = [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
            const concurrent = await Promise.all([1, 2].map(() => request(app).post(issuePath('consumable')).send({
                ...header(), supplyImmediately: true, details: [{ materialId: article.id, quantity: 6 }]
            })));
            expect(concurrent.map(response => response.status).sort()).toEqual([200, 409]);
            const afterConcurrency = await request(app).get('/consumables').query(lookup).expect(200);
            expect(afterConcurrency.body.data[0].currentStock).toBe('5');
        } finally {
            sessionPermissions = undefined;
            sessionAccesses = undefined;
        }
    });


    it.each(['material', 'consumable'])('recupera la salida surtida de %s y su devolución parcial sin repetir movimientos', async resource => {
        const where = { supplierId_materialId: { supplierId: ids.supplier, materialId: ids[resource] } };
        const before = await stockOf(ids[resource]);
        sessionAccesses = [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
        const createKey = randomUUID();
        const returnKey = randomUUID();
        try {
            await prisma.supplierMaterial.update({ where, data: { currentStock: 8, convertedQuantity: 8 } });
            const payload = { ...header(), supplyImmediately: true, details: [detail(resource)] };
            const create = () => request(app).post(issuePath(resource))
                .set('Idempotency-Key', createKey).send(payload).expect(200);
            const saved = await create();
            const { id, details: [line] } = saved.body.goodsIssue;
            expect((await create()).body).toEqual(saved.body);
            expect(Number((await stockOf(ids[resource])).currentStock)).toBe(6);

            const returnLine = (quantity, key) => request(app)
                .patch(`${issuePath(resource)}/${id}/details/${line.id}/returns`)
                .set('Idempotency-Key', key).send({ returnQuantity: quantity });
            const returned = await returnLine(1, returnKey).expect(200);
            expect((await returnLine(1, returnKey).expect(200)).body).toEqual(returned.body);
            expect(Number((await stockOf(ids[resource])).currentStock)).toBe(7);
            expect(await prisma.goodsIssueReturn.count({ where: { goodsIssueId: id } })).toBe(1);
            expect(await prisma.inventoryMovement.count({ where: { goodsIssueId: id } })).toBe(2);

            const rejectedKey = randomUUID();
            const rejected = await returnLine(2, rejectedKey).expect(409);
            expect(rejected.body.meta.operationRejected).toBe(true);
            expect(await prisma.documentOperation.count({ where: { operationId: rejectedKey } })).toBe(0);

            const fullReturn = await returnLine(1, rejectedKey).expect(200);
            expect((await returnLine(1, rejectedKey).expect(200)).body).toEqual(fullReturn.body);
            expect(Number((await stockOf(ids[resource])).currentStock)).toBe(8);
            expect(await prisma.goodsIssueReturn.count({ where: { goodsIssueId: id } })).toBe(2);
        } finally {
            sessionAccesses = undefined;
            await prisma.supplierMaterial.update({
                where, data: { currentStock: before.currentStock, convertedQuantity: before.convertedQuantity }
            });
        }
    });

});
