import { ROLE_KEYS } from '../../../src/constants/roles.js';
import { DEPARTMENT_KEYS } from '../../../src/constants/departments.js';
import { PERMISSIONS } from '../../../src/shared/constants/permissions.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';

const areaKeys = { 'IMPRESIÓN': DEPARTMENT_KEYS.PRINTING, 'TALLER 3D': DEPARTMENT_KEYS.WORKSHOP_3D, 'PT/TRÁFICO': DEPARTMENT_KEYS.PT_TRAFFIC, 'INSTALACIONES': DEPARTMENT_KEYS.INSTALLATIONS, 'ACABADOS': DEPARTMENT_KEYS.FINISHING, 'ROUTER': DEPARTMENT_KEYS.ROUTER };
const areas = ['IMPRESIÓN', 'TALLER 3D', 'PT/TRÁFICO', 'INSTALACIONES', 'ACABADOS', 'ROUTER'];
const suffix = randomUUID().slice(0, 8);
const ids = {};
const sessions = {};
const users = [];
const externalProviders = [];
let prisma;
let app;
let previousSecret;

const header = departmentId => ({
    departmentId, requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client,
    projectNumber: 'ACC-100', requestDate: '2026-10-16T12:00:00.000Z', observations: 'Solicitud operativa'
});
const detail = resource => resource === 'wastes'
    ? { wasteId: ids.waste, quantity: 2 }
    : { materialId: ids[resource], supplierId: ids.supplier, quantity: 2 };
const issuePath = resource => resource === 'wastes' ? '/api/warehouse/waste-issues' : `/api/warehouse/goods-issues/${resource}`;
const readIssue = (response, resource) => response.body[resource === 'wastes' ? 'wasteIssue' : 'goodsIssue'];
const expectNoIssueCost = detail => {
    expect(detail).not.toHaveProperty('maxUnitCost');
    if (detail.waste) expect(detail.waste).not.toHaveProperty('maxUnitCost');
};
const stockSnapshot = () => Promise.all([
    prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier }, orderBy: { id: 'asc' } }),
    prisma.waste.findUnique({ where: { id: ids.waste } }),
    prisma.goodsIssue.count({ where: { clientId: ids.client } }),
    prisma.wasteIssue.count({ where: { clientId: ids.client } })
]);

describe('acceso operativo a salidas e inventario con sesión y políticas reales', () => {
    beforeAll(async () => {
        prisma = (await import('../../../src/lib/prisma.js')).prisma;
        previousSecret = process.env.JWT_SECRET_ACCESS;
        const secret = randomUUID();
        process.env.JWT_SECRET_ACCESS = secret;
        const { registerApiRoutes } = await import('../../../src/routes/api/index.js');
        app = createControllerTestApp({ registerRoutes: router => {
            router.use(cookieParser());
            registerApiRoutes(router);
        } });
        for (const name of ['Pendiente', 'Surtido parcial', 'Surtido', 'Cancelado']) {
            await prisma.fulfillmentStatus.upsert({ where: { name }, update: {}, create: { name } });
        }
        for (const name of ['Aprobada', 'Cancelada']) {
            await prisma.status.upsert({ where: { name }, update: {}, create: { name } });
        }
        const operator = await prisma.role.upsert({ where: { name: 'Operador' }, update: {}, create: { name: 'Operador', key: ROLE_KEYS.OPERATOR } });
        const installer = await prisma.role.upsert({ where: { name: 'Instalador' }, update: {}, create: { name: 'Instalador', key: ROLE_KEYS.INSTALLER } });
        const deniedRole = await prisma.role.upsert({ where: { name: 'Asesor de ventas' }, update: {}, create: { name: 'Asesor de ventas', key: ROLE_KEYS.SALES_ADVISOR } });
        ids.requester = (await prisma.person.create({ data: { fullName: `IT Access Requester ${suffix}` } })).id;
        ids.advisor = (await prisma.person.create({ data: { fullName: `IT Access Advisor ${suffix}` } })).id;
        for (const area of areas) {
            const department = await prisma.department.upsert({ where: { name: area }, update: {}, create: { name: area, key: areaKeys[area] } });
            const roleId = area === 'INSTALACIONES' ? installer.id : operator.id;
            const user = await prisma.user.create({ data: {
                name: `IT Access ${area} ${suffix}`, password: 'integration-only',
                accesses: { create: { roleId, departmentId: department.id } }
            } });
            users.push(user.id);
            sessions[area] = { departmentId: department.id, cookie: `accessToken=${jwt.sign({ id: user.id }, secret, { expiresIn: '10m' })}` };
            await prisma.personRoleDepartment.create({ data: { personId: ids.requester, roleId, departmentId: department.id } });
        }
        const multipleAreas = await prisma.user.create({ data: {
            name: `IT Access Multiple Areas ${suffix}`, password: 'integration-only',
            accesses: { create: areas.slice(0, 2).map(area => ({ roleId: operator.id, departmentId: sessions[area].departmentId })) }
        } });
        users.push(multipleAreas.id);
        sessions.multipleAreas = { cookie: `accessToken=${jwt.sign({ id: multipleAreas.id }, secret, { expiresIn: '10m' })}` };
        const warehouse = await prisma.department.upsert({
            where: { key: DEPARTMENT_KEYS.WAREHOUSE_AND_SUPPLY }, update: {},
            create: { name: 'ALMACÉN Y PROVEDURÍA', key: DEPARTMENT_KEYS.WAREHOUSE_AND_SUPPLY }
        });
        const systems = await prisma.department.upsert({
            where: { key: DEPARTMENT_KEYS.SYSTEMS }, update: {},
            create: { name: 'SISTEMAS', key: DEPARTMENT_KEYS.SYSTEMS }
        });
        for (const [key, name, department] of [
            [ROLE_KEYS.AUXILIARY, 'Auxiliar', warehouse],
            [ROLE_KEYS.COORDINATOR, 'Coordinador', warehouse],
            [ROLE_KEYS.SYSTEM_ADMIN, 'Administrador del sistema', systems]
        ]) {
            const role = await prisma.role.upsert({ where: { key }, update: {}, create: { name, key } });
            const user = await prisma.user.create({ data: {
                name: `IT Access ${key} ${suffix}`, password: 'integration-only',
                accesses: { create: { roleId: role.id, departmentId: department.id } }
            } });
            users.push(user.id);
            sessions[key] = { cookie: `accessToken=${jwt.sign({ id: user.id }, secret, { expiresIn: '10m' })}` };
            if (key === ROLE_KEYS.COORDINATOR) {
                const coordinator = await prisma.user.create({ data: {
                    name: `IT Access Printing Coordinator ${suffix}`, password: 'integration-only',
                    accesses: { create: { roleId: role.id, departmentId: sessions[areas[0]].departmentId } }
                } });
                users.push(coordinator.id);
                sessions.printingCoordinator = { cookie: `accessToken=${jwt.sign({ id: coordinator.id }, secret, { expiresIn: '10m' })}` };
            }
        }
        const denied = await prisma.user.create({ data: {
            name: `IT Access Denied ${suffix}`, password: 'integration-only',
            accesses: { create: { roleId: deniedRole.id, departmentId: sessions[areas[0]].departmentId } }
        } });
        users.push(denied.id);
        ids.deniedCookie = `accessToken=${jwt.sign({ id: denied.id }, secret, { expiresIn: '10m' })}`;
        ids.client = (await prisma.client.create({ data: { name: `IT Access Client ${suffix}`, advisorId: ids.advisor } })).id;
        ids.unit = (await prisma.unitMeasure.create({ data: { name: `IT AU ${suffix}`, symbol: `a${suffix}` } })).id;
        ids.presentation = (await prisma.presentation.create({ data: { name: `IT Access Presentation ${suffix}` } })).id;
        ids.supplier = (await prisma.supplier.create({ data: {
            codeNumber: Number.parseInt(Date.now().toString().slice(-8)), code: `AC${suffix}`,
            legalName: `IT Access Legal ${suffix}`, tradeName: `IT Access Supplier ${suffix}`
        } })).id;
        for (const [resource, type] of [['materials', 'MATERIAL'], ['consumables', 'CONSUMABLE']]) {
            ids[resource] = (await prisma.material.create({ data: {
                name: `IT Access ${resource} ${suffix}`, type, presentationId: ids.presentation, unitMeasureId: ids.unit
            } })).id;
            await prisma.supplierMaterial.create({ data: {
                supplierId: ids.supplier, materialId: ids[resource], currentStock: 10, convertedQuantity: 10, maxUnitCost: 25
            } });
        }
        ids.waste = (await prisma.waste.create({ data: {
            name: `IT Access Waste ${suffix}`, supplierId: ids.supplier, presentationId: ids.presentation,
            unitMeasureId: ids.unit, base: 1, height: 1, currentStock: 10, convertedQuantity: 10, maxUnitCost: 25
        } })).id;
    });

    afterAll(async () => {
        if (prisma) {
            const issueWhere = { clientId: ids.client ?? randomUUID() };
            const goodsMovementWhere = { goodsIssue: issueWhere };
            const wasteMovementWhere = { wasteIssue: issueWhere };
            await prisma.movementDetail.deleteMany({ where: { movement: goodsMovementWhere } });
            await prisma.inventoryMovement.deleteMany({ where: goodsMovementWhere });
            await prisma.wasteMovementDetail.deleteMany({ where: { movement: wasteMovementWhere } });
            await prisma.wasteMovement.deleteMany({ where: wasteMovementWhere });
            await prisma.goodsIssueDetail.deleteMany({ where: { goodsIssue: issueWhere } });
            await prisma.goodsIssue.deleteMany({ where: issueWhere });
            await prisma.wasteIssue.deleteMany({ where: issueWhere });
            await prisma.issueExternalProvider.deleteMany({ where: { id: { in: externalProviders } } });
            if (ids.adjustmentReason) {
                const adjustment = { reasonId: ids.adjustmentReason };
                const inventoryMovement = { stockAdjustment: adjustment };
                const wasteMovement = { wasteStockAdjustment: adjustment };
                await prisma.movementDetail.deleteMany({ where: { movement: inventoryMovement } });
                await prisma.inventoryMovement.deleteMany({ where: inventoryMovement });
                await prisma.wasteMovementDetail.deleteMany({ where: { movement: wasteMovement } });
                await prisma.wasteMovement.deleteMany({ where: wasteMovement });
                await prisma.stockAdjustmentDetail.deleteMany({ where: { stockAdjustment: adjustment } });
                await prisma.stockAdjustment.deleteMany({ where: adjustment });
                await prisma.wasteStockAdjustment.deleteMany({ where: adjustment });
                await prisma.stockAdjustmentReason.delete({ where: { id: ids.adjustmentReason } });
            }
            if (ids.waste) await prisma.waste.delete({ where: { id: ids.waste } });
            if (ids.supplier) {
                await prisma.supplierMaterial.deleteMany({ where: { supplierId: ids.supplier } });
                await prisma.supplier.delete({ where: { id: ids.supplier } });
            }
            await prisma.material.deleteMany({ where: { id: { in: [ids.materials, ids.consumables].filter(Boolean) } } });
            if (ids.presentation) await prisma.presentation.delete({ where: { id: ids.presentation } });
            if (ids.unit) await prisma.unitMeasure.delete({ where: { id: ids.unit } });
            if (ids.client) await prisma.client.delete({ where: { id: ids.client } });
            const persons = [ids.requester, ids.advisor].filter(Boolean);
            await prisma.personRoleDepartment.deleteMany({ where: { personId: { in: persons } } });
            await prisma.person.deleteMany({ where: { id: { in: persons } } });
            await prisma.userRoleDepartment.deleteMany({ where: { userId: { in: users } } });
            await prisma.criticalWriteAudit.deleteMany({ where: { actorId: { in: users } } });
            await prisma.user.deleteMany({ where: { id: { in: users } } });
        }
        if (previousSecret === undefined) delete process.env.JWT_SECRET_ACCESS;
        else process.env.JWT_SECRET_ACCESS = previousSecret;
    });

    it.each(areas)('%s crea y edita solicitudes por API sin descontar stock', async area => {
        const { cookie, departmentId } = sessions[area];
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const before = await stockSnapshot();
            const payload = { ...header(departmentId), details: [detail(resource)] };
            const path = issuePath(resource);
            const created = await request(app).post(path).set('Cookie', cookie).send(payload).expect(resource === 'wastes' ? 201 : 200);
            const issue = readIssue(created, resource);
            expectNoIssueCost(issue.details[0]);
            const edited = await request(app).patch(`${path}/${issue.id}`).set('Cookie', cookie)
                .send({ ...payload, projectNumber: 'ACC-101', details: [{ ...detail(resource), quantity: 3 }] }).expect(200);
            const editedDetail = readIssue(edited, resource).details[0];
            expect(editedDetail.quantity).toBe('3');
            expectNoIssueCost(editedDetail);
            const headerUpdate = await request(app).patch(`${path}/${issue.id}/header`).set('Cookie', cookie)
                .send({ ...header(departmentId), observations: 'Encabezado revisado' }).expect(200);
            expectNoIssueCost(readIssue(headerUpdate, resource).details[0]);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            const saved = await model.findUnique({ where: { id: issue.id }, include: { details: true, fulfillmentStatus: true } });
            expect(saved).toMatchObject({ observations: 'Encabezado revisado', departmentId, fulfillmentStatus: { name: 'Pendiente' } });
            expect(saved.details[0].quantity.toNumber()).toBe(3);
            expect(saved.details.every(row => !row.isSupplied)).toBe(true);
            const listed = await request(app).get(path).set('Cookie', cookie).query({ search: { value: issue.referenceNumber } }).expect(200);
            expect(listed.body.data.map(row => row.id)).toContain(issue.id);
            expect(listed.body.data.find(row => row.id === issue.id)).not.toHaveProperty('details');
            const retrieved = await request(app).get(`${path}/${issue.id}`).set('Cookie', cookie).expect(200);
            const retrievedDetail = readIssue(retrieved, resource).details[0];
            expect(retrievedDetail.id).toBe(saved.details[0].id);
            expectNoIssueCost(retrievedDetail);
            expect((await stockSnapshot()).slice(0, 2)).toEqual(before.slice(0, 2));
        }
    });

    it.each(areas)('%s consulta existencias y selectores sin recibir costos', async area => {
        const { cookie } = sessions[area];
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const result = await request(app).get(`/api/warehouse/${resource}`).set('Cookie', cookie).query({ supplierId: ids.supplier }).expect(200);
            expect(result.body.data).toHaveLength(1);
            expect(result.body.data[0]).not.toHaveProperty('maxUnitCost');
            expect(result.body.data[0]).not.toHaveProperty('unitCost');
        }
        const suppliers = await request(app).get('/api/warehouse/suppliers').set('Cookie', cookie)
            .query({ onlyActive: true, search: { value: suffix } }).expect(200);
        expect(suppliers.body.data.map(row => row.id)).toContain(ids.supplier);
        const persons = await request(app).get('/api/admin/persons').set('Cookie', cookie)
            .query({ department: area, strictDepartmentFilter: true, search: { value: suffix } }).expect(200);
        expect(persons.body.data.map(row => row.id)).toContain(ids.requester);
        const clients = await request(app).get('/api/sales/clients').set('Cookie', cookie).query({ search: { value: suffix } }).expect(200);
        expect(clients.body.data.map(row => row.id)).toContain(ids.client);
    });

    it('recomienda primero al asesor activo vinculado y rechaza clientes inactivos en salidas nuevas', async () => {
        const { cookie, departmentId } = sessions[areas[0]];
        const access = await prisma.personRoleDepartment.findFirstOrThrow({
            where: { personId: ids.requester, departmentId }, select: { roleId: true }
        });
        await prisma.personRoleDepartment.create({ data: { ...access, personId: ids.advisor, departmentId } });
        const list = (params = {}) => request(app).get('/api/admin/persons').set('Cookie', cookie).query({
            department: areas[0], strictDepartmentFilter: true, recommendForClientId: ids.client,
            'order[0][dir]': 'desc', search: suffix, length: 1, ...params
        });
        const pending = [];
        try {
            const first = (await list().expect(200)).body;
            expect(first.recordsFiltered).toBe(2);
            expect(first.data).toMatchObject([{ id: ids.advisor, recommended: true }]);
            const second = (await list({ start: 1 }).expect(200)).body;
            expect(second.data.map(row => row.id)).toEqual([ids.requester]);
            const filtered = (await list({ search: `Requester ${suffix}` }).expect(200)).body;
            expect(filtered.data[0]).not.toHaveProperty('recommended');

            await prisma.person.update({ where: { id: ids.advisor }, data: { isActive: false } });
            const inactiveAdvisor = (await list().expect(200)).body;
            expect(inactiveAdvisor.data.map(row => row.id)).toEqual([ids.requester]);
            expect(inactiveAdvisor.recordsFiltered).toBe(1);

            await prisma.person.update({ where: { id: ids.advisor }, data: { isActive: true } });
            for (const resource of ['materials', 'consumables', 'wastes']) {
                const path = issuePath(resource);
                const payload = { ...header(departmentId), details: [detail(resource)] };
                const created = await request(app).post(path).set('Cookie', cookie)
                    .send(payload).expect(resource === 'wastes' ? 201 : 200);
                pending.push({ resource, path, payload, id: readIssue(created, resource).id });
            }
            await prisma.client.update({ where: { id: ids.client }, data: { isActive: false } });
            const inactiveClient = (await list().expect(200)).body;
            expect(inactiveClient.data[0]).not.toHaveProperty('recommended');
            const clients = await request(app).get('/api/sales/clients').set('Cookie', cookie)
                .query({ onlyActive: true, search: suffix }).expect(200);
            expect(clients.body.data).toEqual([]);
            for (const { path, payload, id } of pending) {
                await request(app).post(path).set('Cookie', cookie).send(payload).expect(404)
                    .expect(({ body }) => expect(body.code).toBe('CLIENT_NOT_FOUND'));
                await request(app).patch(`${path}/${id}`).set('Cookie', cookie).send(payload).expect(200);
                await request(app).patch(`${path}/${id}/header`).set('Cookie', cookie)
                    .send({ ...header(departmentId), observations: 'Conserva el cliente original' }).expect(200);
            }
        } finally {
            await prisma.client.update({ where: { id: ids.client }, data: { isActive: true } });
            await prisma.person.update({ where: { id: ids.advisor }, data: { isActive: true } });
            await prisma.personRoleDepartment.deleteMany({ where: { personId: ids.advisor, departmentId } });
            for (const { resource, id } of pending) {
                if (resource === 'wastes') {
                    await prisma.wasteIssue.delete({ where: { id } });
                } else {
                    await prisma.goodsIssueDetail.deleteMany({ where: { goodsIssueId: id } });
                    await prisma.goodsIssue.delete({ where: { id } });
                }
            }
        }
    });

    it.each(['IMPRESIÓN', 'printingCoordinator'])('%s sólo consulta y registra salidas para su área, incluso con IDs o permisos manipulados', async sessionKey => {
        const { cookie } = sessions[sessionKey];
        const ownDepartmentId = sessions[areas[0]].departmentId;
        const foreignDepartmentId = sessions[areas[1]].departmentId;
        const before = await stockSnapshot();
        const departments = await request(app).get('/api/admin/departments').set('Cookie', cookie)
            .query({ context: 'issues' }).expect(200);
        expect(departments.body.data.map(row => row.id)).toEqual([ownDepartmentId]);
        expect(departments.body.recordsTotal).toBe(1);
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const path = issuePath(resource);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            const where = { clientId: ids.client, ...(resource !== 'wastes' && { type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE' }) };
            const own = await model.findFirst({ where: { ...where, departmentId: ownDepartmentId }, include: { details: true } });
            const foreign = await model.findFirst({ where: { ...where, departmentId: foreignDepartmentId }, include: { details: true } });
            const result = await request(app).get(path).set('Cookie', cookie).query({ clientId: ids.client }).expect(200);
            expect(result.body.data.map(row => row.id)).toEqual([own.id]);
            expect(result.body.recordsTotal).toBe(1);
            expect(result.body.recordsFiltered).toBe(1);
            const outside = await request(app).get(path).set('Cookie', cookie)
                .query({ clientId: ids.client, departmentId: foreignDepartmentId }).expect(200);
            expect(outside.body).toMatchObject({ data: [], recordsTotal: 0, recordsFiltered: 0 });
            await request(app).get(`${path}/${foreign.id}`).set('Cookie', cookie).expect(404);
            const forged = { ...header(foreignDepartmentId), details: [detail(resource)],
                accesses: [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN }], scope: { canReadAll: true } };
            await request(app).post(path).set('Cookie', cookie).send(forged).expect(403);
            for (const suffix of ['', '/header']) {
                await request(app).patch(`${path}/${foreign.id}${suffix}`).set('Cookie', cookie)
                    .send({ ...header(ownDepartmentId), details: [detail(resource)] }).expect(404);
                await request(app).patch(`${path}/${own.id}${suffix}`).set('Cookie', cookie).send(forged).expect(403);
            }
            expect(await model.findUnique({ where: { id: own.id }, include: { details: true } })).toEqual(own);
            expect(await model.findUnique({ where: { id: foreign.id }, include: { details: true } })).toEqual(foreign);
        }
        expect(await stockSnapshot()).toEqual(before);
    });

    it('conserva el área original al editar, incluso con dos asignaciones operativas autorizadas', async () => {
        const { cookie } = sessions.multipleAreas;
        const [originalArea, otherArea] = areas.map(area => sessions[area].departmentId);
        const departments = await request(app).get('/api/admin/departments').set('Cookie', cookie)
            .query({ context: 'issues' }).expect(200);
        expect(departments.body.data.map(row => row.id)).toEqual(expect.arrayContaining([originalArea, otherArea]));

        for (const resource of ['materials', 'consumables', 'wastes']) {
            const path = issuePath(resource);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            const { id } = await model.findFirstOrThrow({
                where: { clientId: ids.client, departmentId: originalArea,
                    ...(resource !== 'wastes' && { type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE' }) },
                select: { id: true }
            });
            const payload = { ...header(otherArea), details: [detail(resource)] };
            for (const suffix of ['', '/header']) {
                await request(app).patch(`${path}/${id}${suffix}`).set('Cookie', cookie).send(payload).expect(403);
            }
            expect((await model.findUniqueOrThrow({ where: { id } })).departmentId).toBe(originalArea);
        }
    });

    it.each([
        ['Almacén', ROLE_KEYS.COORDINATOR], ['Sistemas', ROLE_KEYS.SYSTEM_ADMIN]
    ])('%s administra proveedores por área y registra los tres tipos de salida sin contacto', async (label, role) => {
        const { cookie } = sessions[role];
        const directory = '/api/warehouse/issue-external-providers';
        const departmentId = sessions[areas[0]].departmentId;
        const otherArea = sessions[areas[1]].departmentId;
        const name = `IT Access proveedor externo ${label} ${suffix}`;
        await request(app).get('/api/auth/me').set('Cookie', cookie).expect(200)
            .expect(({ body }) => expect(body.user.permissions).toContain(PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE));
        await request(app).get(directory).set('Cookie', sessions.printingCoordinator.cookie).expect(403);
        await request(app).post(directory).set('Cookie', cookie).send({ name }).expect(400);
        const { body: { entry } } = await request(app).post(directory).set('Cookie', cookie)
            .send({ name, departmentId }).expect(201);
        externalProviders.push(entry.id);
        expect(entry).toMatchObject({ version: 0, departmentId, department: { id: departmentId, name: areas[0] } });
        for (const [area, shouldAppear] of [[departmentId, true], [otherArea, false]]) {
            const { body } = await request(app).get(directory).set('Cookie', cookie).query({ departmentId: area, search: name }).expect(200);
            expect(body.data.map(provider => provider.id)).toEqual(shouldAppear ? [entry.id] : []);
        }
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const { requesterId: _requester, ...data } = header(departmentId);
            const command = { ...data, externalIssueProviderId: entry.id, details: [detail(resource)], supplyImmediately: false };
            const before = await stockSnapshot();
            await request(app).post(issuePath(resource)).set('Cookie', cookie)
                .send({ ...command, requesterId: ids.requester }).expect(400)
                .expect(({ body }) => expect(body.errors).toHaveProperty('externalIssueProviderId'));
            await request(app).post(issuePath(resource)).set('Cookie', cookie)
                .send({ ...data, details: command.details }).expect(400)
                .expect(({ body }) => expect(body.errors).toHaveProperty('requesterId'));
            await request(app).post(issuePath(resource)).set('Cookie', sessions.printingCoordinator.cookie).send(command).expect(403);
            await request(app).post(issuePath(resource)).set('Cookie', cookie).send({ ...command, departmentId: otherArea }).expect(400);
            expect(await stockSnapshot()).toEqual(before);
            const result = await request(app).post(issuePath(resource)).set('Cookie', cookie).send(command)
                .expect(resource === 'wastes' ? 201 : 200);
            const id = readIssue(result, resource).id;
            await request(app).patch(`${issuePath(resource)}/${id}/header`).set('Cookie', cookie)
                .send({ ...data, externalIssueProviderId: entry.id, requesterId: ids.requester }).expect(400);
            await request(app).patch(`${issuePath(resource)}/${id}/header`).set('Cookie', cookie)
                .send(data).expect(400);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            expect(await model.findUniqueOrThrow({ where: { id } })).toMatchObject({
                departmentId, externalIssueProviderId: entry.id, requesterId: null,
                externalIssueContactId: null, requesterName: name
            });
        }
        const updated = { name, departmentId: otherArea, isActive: false, expectedVersion: entry.version };
        await request(app).put(`${directory}/inválido`).set('Cookie', cookie).send(updated).expect(400);
        await request(app).put(`${directory}/${entry.id}`).set('Cookie', cookie).send(updated).expect(200)
            .expect(({ body }) => expect(body.entry).toMatchObject({ version: 1, departmentId: otherArea, isActive: false }));
        await request(app).put(`${directory}/${entry.id}`).set('Cookie', cookie).send(updated).expect(409);
        await request(app).get(directory).set('Cookie', cookie).query({ departmentId: otherArea, search: name }).expect(200)
            .expect(({ body }) => expect(body.data).toEqual([]));
        await request(app).get(directory).set('Cookie', cookie).query({ management: true, search: name }).expect(200)
            .expect(({ body }) => expect(body.data).toMatchObject([{ id: entry.id, isActive: false, departmentId: otherArea }]));
    });

    it.each([[ROLE_KEYS.AUXILIARY, undefined, true], [ROLE_KEYS.COORDINATOR, undefined, true], [ROLE_KEYS.COORDINATOR, false, false]])(
        'Almacén / %s consulta y registra para otra área con surtido solicitado %s', async (roleKey, supplyImmediately, supplied) => {
        const { cookie } = sessions[roleKey];
        const departmentId = sessions[areas[1]].departmentId;
        const [beforeStock, beforeWaste] = await stockSnapshot();
        const departments = await request(app).get('/api/admin/departments').set('Cookie', cookie)
            .query({ context: 'issues', length: '100' }).expect(200);
        expect(departments.body.data.map(row => row.id)).toEqual(expect.arrayContaining(areas.map(area => sessions[area].departmentId)));
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const path = issuePath(resource);
            const result = await request(app).get(path).set('Cookie', cookie)
                .query({ clientId: ids.client, length: '100' }).expect(200);
            expect(new Set(result.body.data.map(row => row.departmentId))).toEqual(new Set(areas.map(area => sessions[area].departmentId)));
            const row = result.body.data.find(row => row.departmentId === departmentId);
            const read = await request(app).get(`${path}/${row.id}`).set('Cookie', cookie).expect(200);
            expect(readIssue(read, resource).details[0].maxUnitCost).toBe('25');
            const created = await request(app).post(path).set('Cookie', cookie)
                .send({ ...header(departmentId), details: [detail(resource)],
                    ...(supplyImmediately !== undefined && { supplyImmediately })
                }).expect(resource === 'wastes' ? 201 : 200);
            const issued = readIssue(created, resource);
            expect(issued).toMatchObject({ departmentId, details: [expect.objectContaining({ maxUnitCost: '25' })] });
            expect(Number(issued.details[0].suppliedQuantity ?? 0)).toBe(supplied ? 2 : 0);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            const saved = await model.findUniqueOrThrow({ where: { id: issued.id }, include: { fulfillmentStatus: true } });
            expect(saved.fulfillmentStatus.name).toBe(supplied ? 'Surtido' : 'Pendiente');
        }
        const [afterStock, afterWaste] = await stockSnapshot();
        const change = supplied ? 2 : 0;
        expect(afterStock.map(row => Number(row.currentStock))).toEqual(beforeStock.map(row => Number(row.currentStock) - change));
        expect(Number(afterWaste.currentStock)).toBe(Number(beforeWaste.currentStock) - change);
    });

    it('Almacén y Sistemas editan SKU y pueden resolver las etiquetas anteriores', async () => {
        const path = '/api/admin/catalogs/materials/barcode-directory';
        const inventory = '/api/warehouse/materials';
        const reader = sessions.printingCoordinator.cookie;
        const warehouse = sessions[ROLE_KEYS.COORDINATOR].cookie;
        const systems = sessions[ROLE_KEYS.SYSTEM_ADMIN].cookie;
        const article = await prisma.material.findUniqueOrThrow({ where: { id: ids.materials } });
        const offer = await prisma.supplierMaterial.findUniqueOrThrow({
            where: { supplierId_materialId: { supplierId: ids.supplier, materialId: article.id } }
        });
        const alias = `LONA-${suffix.toUpperCase()}`;
        const payload = { scope: 'offers', expectedSku: offer.internalSku, suffix: alias };
        await request(app).get(path).set('Cookie', reader).expect(403);
        await request(app).get(inventory).set('Cookie', reader).query({ barcode: offer.internalSku }).expect(403);
        const { body: list } = await request(app).get(inventory).set('Cookie', reader).query({ supplierId: ids.supplier }).expect(200);
        expect(list.data[0]).not.toHaveProperty('internalSku');
        expect(list.data[0].material).not.toHaveProperty('skuOverrides');

        await request(app).patch(`${path}/${offer.id}`).set('Cookie', reader).send(payload).expect(403);
        const { body: edited } = await request(app).patch(`${path}/${offer.id}`).set('Cookie', warehouse).send(payload).expect(200);
        expect(edited.sku).toBe(`NX-INV-${alias}`);
        await request(app).patch(`${path}/${offer.id}`).set('Cookie', systems).send(payload).expect(409);
        const { body: changed } = await request(app).patch(`${path}/${offer.id}`).set('Cookie', systems)
            .send({ ...payload, expectedSku: edited.sku, suffix: `NUEVO-${suffix.toUpperCase()}` }).expect(200);
        for (const barcode of [offer.internalSku, edited.sku, changed.sku]) {
            const { body: matches } = await request(app).get(inventory).set('Cookie', warehouse).query({ barcode }).expect(200);
            expect(matches.data).toMatchObject([{ id: offer.id }]);
        }
        const { body: book } = await request(app).get(path).set('Cookie', systems)
            .query({ supplier: `IT Access Supplier ${suffix}` }).expect(200);
        expect(book.data).toEqual(expect.arrayContaining([
            expect.objectContaining({ id: offer.id, sku: changed.sku, generatedSku: offer.internalSku })
        ]));
        for (const sku of [offer.internalSku, edited.sku, changed.sku]) {
            const { body: matching } = await request(app).get(path).set('Cookie', systems).query({ sku }).expect(200);
            expect(matching.data).toMatchObject([{ id: offer.id, sku: changed.sku }]);
        }

        const articlePayload = { scope: 'articles', expectedSku: article.internalSku, suffix: alias };
        const { body: named } = await request(app).patch(`${path}/${article.id}`).set('Cookie', warehouse).send(articlePayload).expect(200);
        const another = await prisma.material.findUniqueOrThrow({ where: { id: ids.consumables } });
        await request(app).patch(`${path}/${another.id}`).set('Cookie', warehouse)
            .send({ ...articlePayload, expectedSku: another.internalSku }).expect(409);
        const { body: restored } = await request(app).patch(`${path}/${article.id}`).set('Cookie', warehouse)
            .send({ ...articlePayload, expectedSku: named.sku, suffix: '' }).expect(200);
        expect(restored.sku).toBe(article.internalSku);
        const { body: known } = await request(app).get(inventory).set('Cookie', systems)
            .query({ catalog: 'true', barcode: named.sku, supplierId: ids.supplier }).expect(200);
        expect(known.data).toMatchObject([{ id: article.id }]);
    });

    it('Sólo Compras puede vincular códigos de proveedor', async () => {
        const path = '/api/warehouse/materials/barcodes';
        const input = { supplierId: ids.supplier, materialId: ids.materials, code: `BAR-${suffix}` };
        await request(app).post(path).send(input).expect(401);
        await request(app).post(path).set('Cookie', sessions.printingCoordinator.cookie).send(input).expect(403);
        const where = { supplierId_code: { supplierId: input.supplierId, code: input.code } };
        expect(await prisma.supplierArticleBarcode.findUnique({ where })).toBeNull();

        await request(app).post(path).set('Cookie', sessions[ROLE_KEYS.COORDINATOR].cookie).send(input).expect(200);
        expect(await prisma.supplierArticleBarcode.findUnique({ where })).toMatchObject(input);
    });

    it.each(['IMPRESIÓN', 'printingCoordinator'])('%s rechaza surtido, devoluciones, cambios de inventario y altas comerciales sin efectos persistidos', async sessionKey => {
        const { cookie } = sessions[sessionKey];
        const before = await stockSnapshot();
        const rejectedName = `IT Access Rejected ${suffix} ${sessionKey}`;
        const directorySnapshot = () => Promise.all([
            prisma.client.count({ where: { name: rejectedName } }),
            prisma.supplier.count({ where: { tradeName: rejectedName } })
        ]);
        const beforeDirectory = await directorySnapshot();
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const path = issuePath(resource);
            const model = resource === 'wastes' ? prisma.wasteIssue : prisma.goodsIssue;
            const issue = await model.findFirst({ where: {
                clientId: ids.client,
                departmentId: sessions[areas[0]].departmentId,
                ...(resource !== 'wastes' && { type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE' })
            }, include: { details: true } });
            const detailId = issue.details[0].id;
            await request(app).post(path).set('Cookie', cookie)
                .send({ ...header(sessions[areas[0]].departmentId), details: [detail(resource)], supplyImmediately: true }).expect(403);
            await request(app).patch(`${path}/${issue.id}/details`).set('Cookie', cookie)
                .send({ details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 3 }] }).expect(403);
            await request(app).patch(`${path}/${issue.id}/details/${detailId}/returns`).set('Cookie', cookie)
                .send({ returnQuantity: 1 }).expect(403);
            if (resource !== 'wastes') {
                await request(app).delete(`/api/warehouse/${resource}/${ids[resource]}`).set('Cookie', cookie).expect(403);
            }
            const saved = await model.findUnique({ where: { id: issue.id }, include: { details: true } });
            expect(saved.details.every(row => !row.isSupplied)).toBe(true);
            const inventoryPayload = {
                operationId: randomUUID(),
                name: `IT Access Rejected ${suffix}`, supplierId: ids.supplier,
                materialId: ids.materials, presentationId: ids.presentation, unitMeasureId: ids.unit,
                base: 1, height: 1, maxUnitCost: 1, [resource === 'wastes' ? 'initialQuantity' : 'newStock']: 1, isActive: true
            };
            await request(app).post(`/api/warehouse/${resource}`).set('Cookie', cookie).send(inventoryPayload).expect(403);
            const itemId = resource === 'wastes' ? ids.waste : ids[resource];
            await request(app).patch(`/api/warehouse/${resource}/${itemId}`).set('Cookie', cookie)
                .send({ expectedVersion: 0, expectedMaterialVersion: 0, name: inventoryPayload.name, supplierId: ids.supplier, maxUnitCost: 1, isActive: true }).expect(403);
            await request(app).patch(`/api/warehouse/${resource}/${itemId}/stock`).set('Cookie', cookie)
                .send({ expectedVersion: 0, newStock: 1, supplierId: ids.supplier, reasonId: randomUUID() }).expect(403);
        }
        await request(app).get('/api/warehouse/wastes/material-templates').set('Cookie', cookie)
            .query({ supplierId: ids.supplier }).expect(403);
        await request(app).get('/api/warehouse/reports/inventory/excel').set('Cookie', cookie).expect(403);
        await request(app).post(`/api/warehouse/wastes/${ids.waste}/stock-additions`).set('Cookie', cookie).send({ operationId: randomUUID(), quantity: 1 }).expect(403);
        await request(app).post('/api/warehouse/suppliers').set('Cookie', cookie)
            .send({ legalName: rejectedName, tradeName: rejectedName, isActive: true }).expect(403);
        await request(app).post('/api/sales/clients').set('Cookie', cookie)
            .send({ name: rejectedName, isActive: true }).expect(403);
        expect(await directorySnapshot()).toEqual(beforeDirectory);
        expect(await stockSnapshot()).toEqual(before);
    });

    it('distingue sesión ausente de rol no autorizado sin crear documentos', async () => {
        const before = await stockSnapshot();
        for (const resource of ['materials', 'consumables', 'wastes']) {
            const path = issuePath(resource);
            const payload = { ...header(sessions[areas[0]].departmentId), details: [detail(resource)] };
            const unauthenticated = await request(app).post(path).send(payload).expect(401);
            expect(unauthenticated.body.code).toBe('INVALID_AUTH');
            const forbidden = await request(app).post(path).set('Cookie', ids.deniedCookie).send(payload).expect(403);
            expect(forbidden.body.code).toBe('FORBIDDEN');
            await request(app).get(`/api/warehouse/${resource}`).set('Cookie', ids.deniedCookie).expect(403);
        }
        expect(await stockSnapshot()).toEqual(before);
    });

    it('aplica el ajuste manual sólo con la asignación autorizada y conserva una sola operación', async () => {
        ids.adjustmentReason = (await prisma.stockAdjustmentReason.create({
            data: { name: `IT Access Quantity ${suffix}` }
        })).id;
        const before = await stockSnapshot();
        const receipts = await prisma.goodsReceipt.count({ where: { supplierId: ids.supplier } });

        for (const [resource, actor] of [
            ['materials', ROLE_KEYS.COORDINATOR],
            ['consumables', ROLE_KEYS.SYSTEM_ADMIN],
            ['wastes', ROLE_KEYS.COORDINATOR]
        ]) {
            const isWaste = resource === 'wastes';
            const id = isWaste ? ids.waste : ids[resource];
            const getStock = () => isWaste
                ? prisma.waste.findUniqueOrThrow({ where: { id } })
                : prisma.supplierMaterial.findUniqueOrThrow({
                    where: { supplierId_materialId: { supplierId: ids.supplier, materialId: id } }
                });
            const original = await getStock();
            const payload = {
                expectedVersion: original.version,
                newStock: Number(original.currentStock) - 1,
                reasonId: ids.adjustmentReason,
                observations: 'Conteo físico verificado',
                ...(isWaste ? {} : { supplierId: ids.supplier })
            };
            const patch = session => request(app).patch(`/api/warehouse/${resource}/${id}/stock`)
                .set('Cookie', session.cookie).send(payload);

            await patch(sessions[ROLE_KEYS.AUXILIARY]).expect(403);
            await patch(sessions.printingCoordinator).expect(403);
            expect((await getStock()).version).toBe(original.version);
            await patch(sessions[actor]).expect(200);
            await patch(sessions[actor]).expect(409).expect(response =>
                expect(response.body.code).toBe('RECORD_VERSION_CONFLICT'));
            expect(Number((await getStock()).currentStock)).toBe(payload.newStock);
        }

        const where = { reasonId: ids.adjustmentReason };
        const adjustments = await prisma.stockAdjustment.findMany({ where, include: { movement: true } });
        const wasteAdjustments = await prisma.wasteStockAdjustment.findMany({ where, include: { movement: true } });
        expect(adjustments).toHaveLength(2);
        expect(wasteAdjustments).toHaveLength(1);
        expect(adjustments.every(row => row.referenceNumber.startsWith('AJU-') && row.movement)).toBe(true);
        expect(wasteAdjustments[0].referenceNumber).toMatch(/^AME-/);
        expect(wasteAdjustments[0].movement).not.toBeNull();
        expect((await stockSnapshot()).slice(2)).toEqual(before.slice(2));
        expect(await prisma.goodsReceipt.count({ where: { supplierId: ids.supplier } })).toBe(receipts);
        await request(app).get('/api/warehouse/inventory-imports/materials/template?mode=adjust')
            .set('Cookie', sessions[ROLE_KEYS.COORDINATOR].cookie).expect(403);
    });
});
