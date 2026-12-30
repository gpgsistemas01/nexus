import { randomUUID } from 'node:crypto';
import { DEPARTMENT_KEYS } from '../../../src/constants/departments.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

import { ROLE_KEYS } from '../../../src/constants/roles.js';
import { getGrantedPermissions } from '../../../src/constants/permissions.js';
import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';
import { wasteIssueUpdateValidation } from '../../../src/validators/forms/wasteIssueValidations.js';
import { validate } from '../../../src/middleware/validatorMiddleware.js';
import { withPiecePresentation } from '../../helpers/withPiecePresentation.js';

const suffix = Math.random().toString(36).slice(2, 8);
const ids = {};
let app;
let prisma;

const cleanCreatedRecords = async () => {
  if (!prisma) return;
  const issues = await prisma.wasteIssue.findMany({
    where: { createdBy: { name: { startsWith: `ITWasteIssueUser${ suffix }` } } },
    select: { id: true }
  });
  const issueIds = issues.map(({ id }) => id);
  const entries = await prisma.wasteStockEntry.findMany({
    where: { createdById: ids.user }, select: { id: true, wasteMovementId: true }
  });
  const movements = await prisma.wasteMovement.findMany({ where: { wasteIssueId: { in: issueIds } }, select: { id: true } });
  await prisma.wasteIssueReturn.deleteMany({ where: { wasteIssueId: { in: issueIds } } });
  await prisma.wasteIssueDetail.deleteMany({ where: { wasteIssueId: { in: issueIds } } });
  await prisma.wasteIssueRollCut.deleteMany({
    where: { sourceMovementDetail: { movement: { wasteIssueId: { in: issueIds } } } }
  });
  await prisma.wasteStockEntry.deleteMany({ where: { id: { in: entries.map(({ id }) => id) } } });
  const movementIds = [...movements.map(({ id }) => id), ...entries.map(({ wasteMovementId }) => wasteMovementId)];
  await prisma.wasteMovementDetail.deleteMany({ where: { movementId: { in: movementIds } } });
  await prisma.wasteMovement.deleteMany({ where: { id: { in: movementIds } } });
  await prisma.wasteIssue.deleteMany({ where: { id: { in: issueIds } } });
  await prisma.waste.deleteMany({ where: { id: { in: [ids.waste, ids.secondWaste, ids.partialWaste].filter(Boolean) } } });
  if (ids.rollMaterial) {
    await prisma.waste.deleteMany({ where: { sourceMaterialId: ids.rollMaterial } });
    await prisma.material.delete({ where: { id: ids.rollMaterial } });
  }
  await prisma.supplierMaterial.deleteMany({ where: { id: ids.supplierMaterial } });
  await prisma.material.deleteMany({ where: { id: ids.material } });
  await prisma.supplier.deleteMany({ where: { id: ids.supplier } });
  await prisma.documentOperation.deleteMany({ where: { userId: ids.user } });
  await prisma.criticalWriteAudit.deleteMany({ where: { actorId: ids.user } });
  await prisma.user.deleteMany({ where: { id: ids.user } });
  await prisma.client.deleteMany({ where: { id: ids.client } });
  await prisma.person.deleteMany({ where: { id: { in: [ids.requester, ids.advisor] } } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.presentation.deleteMany({ where: { id: ids.presentation } });
  await prisma.unitMeasure.deleteMany({ where: { id: ids.unit } });
};

describe('waste issue controller database integration', () => {
  beforeAll(async () => {
    const prismaModule = await import('../../../src/lib/prisma.js');
    const controller = await import('../../../src/controllers/api/warehouse/wasteIssueController.js');
    const movementController = await import('../../../src/controllers/api/admin/movementController.js');
    prisma = prismaModule.prisma;
    app = createControllerTestApp({
      registerRoutes: router => {
        router.use((req, _res, next) => {
          const accesses = [{ roleKey: ROLE_KEYS.SYSTEM_ADMIN, departmentKey: DEPARTMENT_KEYS.SYSTEMS }];
          req.user = { id: ids.user, accesses, permissions: getGrantedPermissions(accesses) };
          next();
        });
        router.get('/waste-issues/:id', controller.getWasteIssue);
        router.get('/waste-issues', controller.getAllWasteIssues);
        router.get('/waste-movements', movementController.getAllWasteMovements);
        router.post('/waste-issues', controller.registerWasteIssue);
        router.patch('/waste-issues/:id', wasteIssueUpdateValidation, validate, controller.editWasteIssue);
        router.patch('/waste-issues/:id/header', controller.editWasteIssueHeader);
        router.patch('/waste-issues/:id/details', controller.editWasteIssueDetails);
        router.post('/waste-issues/:id/details', controller.registerWasteIssueDetails);
        router.patch('/waste-issues/:id/details/:detailId/returns', controller.registerWasteIssueDetailReturn);
      }
    });

    const statuses = ['Pendiente', 'Surtido parcial', 'Surtido', 'Cancelado'];

    for (const name of statuses) {
      await prisma.fulfillmentStatus.upsert({
        where: { name },
        update: {},
        create: { name }
      });
    }
    for (const name of ['Aprobada', 'Cancelada']) {
      await prisma.status.upsert({ where: { name }, update: {}, create: { name } });
    }
    const unit = await prisma.unitMeasure.create({ data: { name: `IT WI Unit ${ suffix }`, symbol: `w${ suffix.slice(0, 4) }` } });
    const presentation = await prisma.presentation.create({ data: { name: `IT WasteIssue Presentation ${ suffix }` } });
    const supplier = await prisma.supplier.create({
      data: { codeNumber: Number.parseInt(Date.now().toString().slice(-8)), code: `WI${ suffix }`, legalName: `IT WasteIssue Supplier Legal ${ suffix }`, tradeName: `IT WasteIssue Supplier ${ suffix }` }
    });
    const material = await prisma.material.create({
      data: { name: `IT WasteIssue Material ${ suffix }`, unitMeasureId: unit.id, presentationId: presentation.id }
    });
    const supplierMaterial = await prisma.supplierMaterial.create({
      data: { materialId: material.id, supplierId: supplier.id, maxUnitCost: 25 }
    });
    const waste = await prisma.waste.create({
      data: {
        name: material.name,
        supplierId: supplier.id,
        presentationId: presentation.id,
        unitMeasureId: unit.id,
        base: 1,
        height: 1,
        maxUnitCost: 25,
        currentStock: 10,
        convertedQuantity: 10
      }
    });
    const secondWaste = await prisma.waste.create({
      data: {
        name: `${ material.name } secundario`,
        supplierId: supplier.id,
        presentationId: presentation.id,
        unitMeasureId: unit.id,
        base: 1,
        height: 1,
        maxUnitCost: 25,
        currentStock: 10,
        convertedQuantity: 10
      }
    });
    const user = await prisma.user.create({ data: { name: `ITWasteIssueUser${ suffix }`, password: 'integration-only' } });
    const department = await prisma.department.create({ data: { name: `IT Waste Issue Area ${ suffix }` } });
    const requester = await prisma.person.create({ data: { fullName: `IT Waste Issue Requester ${ suffix }` } });
    const advisor = await prisma.person.create({ data: { fullName: `IT Waste Issue Advisor ${ suffix }` } });
    const client = await prisma.client.create({ data: { name: `IT Waste Issue Client ${ suffix }`, advisorId: advisor.id } });
    Object.assign(ids, {
      unit: unit.id, presentation: presentation.id, supplier: supplier.id, material: material.id,
      supplierMaterial: supplierMaterial.id, waste: waste.id, secondWaste: secondWaste.id, user: user.id,
      department: department.id, requester: requester.id, advisor: advisor.id, client: client.id
    });
  });

  afterAll(cleanCreatedRecords);

  it('surte tiras de un mismo rollo de merma, ingresa el resto una vez y devuelve la tira completa', async () => {
    const presentation = await prisma.presentation.upsert({
      where: { name: 'ROLLO' }, update: {}, create: { name: 'ROLLO' }
    });
    const unit = await prisma.unitMeasure.upsert({
      where: { name_symbol: { name: 'METROS CUADRADOS', symbol: 'M2' } },
      update: {}, create: { name: 'METROS CUADRADOS', symbol: 'M2' }
    });
    const name = `IT WI Corte ${suffix}`;
    const dimensions = { base: 2, height: 50, presentationId: presentation.id, unitMeasureId: unit.id };
    const material = await prisma.material.create({ data: { name, ...dimensions } });
    ids.rollMaterial = material.id;
    const origin = await prisma.waste.create({ data: {
      name, ...dimensions, sourceMaterialId: material.id, supplierId: ids.supplier,
      maxUnitCost: 25, currentStock: 2, convertedQuantity: 200
    } });
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department,
      projectNumber: 'CORTE', requestDate: '2026-08-11T12:30:00.000Z',
      details: [6, 9].map(quantity => ({ wasteId: origin.id, quantity, rollGroup: 1 }))
    }).expect(201);
    const issue = created.body.wasteIssue;
    const lines = [...issue.details].sort((a, b) => Number(a.quantity) - Number(b.quantity));
    expect(lines.map(line => [Number(line.quantity), Number(line.convertedQuantity), line.rollGroup]))
      .toEqual([[6, 12, 1], [9, 18, 1]]);
    const details = lines.map(line => ({
      id: line.id, isSupplied: true, quantityToSupply: Number(line.quantity),
      expectedSuppliedQuantity: 0, projectConvertedQuantity: Number(line.convertedQuantity),
      rollGroup: 2
    }));
    const supplyPath = `/waste-issues/${issue.id}/details`;
    await request(app).patch(supplyPath).send({
      details: [{ ...details[0], quantityToSupply: 2 }]
    }).expect(409);
    const stock = () => prisma.waste.findUnique({ where: { id: origin.id } });
    expect(Number((await stock()).currentStock)).toBe(2);
    const operationKey = randomUUID();
    const supplied = await request(app).patch(supplyPath).set('Idempotency-Key', operationKey)
      .send({ details }).expect(200);
    await request(app).patch(supplyPath).set('Idempotency-Key', operationKey)
      .send({ details }).expect(200);
    const cutIds = supplied.body.wasteIssue.details.map(line => line.rollCutId);
    expect(cutIds[0]).toBeTruthy();
    expect(new Set(cutIds).size).toBe(1);
    expect(supplied.body.wasteIssue.details.every(line => line.rollGroup === 2)).toBe(true);
    expect(Number((await stock()).currentStock)).toBe(1);
    expect(Number((await stock()).convertedQuantity)).toBe(100);
    const cut = await prisma.wasteIssueRollCut.findUnique({
      where: { id: cutIds[0] }, include: { remainderEntry: { include: { waste: true } } }
    });
    expect(cut.remainderEntry.referenceNumber).toMatch(/^EME-/);
    const remainder = cut.remainderEntry.waste;
    expect([Number(remainder.base), Number(remainder.height), Number(remainder.currentStock),
      Number(remainder.convertedQuantity), Number(remainder.maxUnitCost), remainder.weightKg])
      .toEqual([2, 35, 1, 70, 25, null]);

    const returnPath = `${supplyPath}/${lines[0].id}/returns`;
    await request(app).patch(returnPath).send({ returnQuantity: 3 }).expect(409);
    const returned = await request(app).patch(returnPath).send({ returnQuantity: 6 }).expect(200);
    expect(Number(returned.body.wasteIssueReturn.detail.returnedQuantity)).toBe(6);
    const piece = await prisma.waste.findUnique({ where: { id: returned.body.wasteIssueReturn.wasteId } });
    expect([Number(piece.base), Number(piece.height), Number(piece.currentStock), Number(piece.convertedQuantity)])
      .toEqual([2, 6, 1, 12]);
    expect(Number((await stock()).currentStock)).toBe(1);

    const immediate = await request(app).post('/waste-issues').send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department,
      projectNumber: 'CORTE-TODO', requestDate: '2026-08-11T12:30:00.000Z',
      supplyImmediately: true,
      details: [{ wasteId: origin.id, quantity: 50, rollGroup: 1 }]
    }).expect(201);
    const [wholeCutLine] = immediate.body.wasteIssue.details;
    expect(wholeCutLine.isSupplied).toBe(true);
    const wholeCut = await prisma.wasteIssueRollCut.findUnique({ where: { id: wholeCutLine.rollCutId } });
    expect(wholeCut.remainderEntryId).toBeNull();
    expect(Number((await stock()).currentStock)).toBe(0);
  });

  it('rechaza merma sin costo y descarta el costo manipulado sin crear documentos ni descontar stock', async () => {
    const beforeCount = await prisma.wasteIssue.count({ where: { createdById: ids.user } });
    try {
      for (const maxUnitCost of [null, 0]) {
        await prisma.waste.update({ where: { id: ids.waste }, data: { maxUnitCost } });
        const before = await prisma.waste.findUnique({ where: { id: ids.waste } });
        const response = await request(app).post('/waste-issues').send({
          requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department,
          projectNumber: 'SIN-COSTO', requestDate: '2026-08-11T12:30:00.000Z',
          details: [{ wasteId: ids.waste, quantity: 2, maxUnitCost: 999 }]
        }).expect(409);
        expect(response.body.code).toBe('WASTE_ISSUE_MISSING_MAX_UNIT_COST');
        expect(await prisma.wasteIssue.count({ where: { createdById: ids.user } })).toBe(beforeCount);
        expect(await prisma.waste.findUnique({ where: { id: ids.waste } })).toEqual(before);
      }
    } finally {
      await prisma.waste.update({ where: { id: ids.waste }, data: { maxUnitCost: 25 } });
    }
  });

  it('crea y surte una salida por HTTP, persiste estados, stock y movimiento', async () => {
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-100',
      requestDate: '2026-08-11T12:30:00.000Z',
      observations: 'Integración de salida de merma',
      details: [{ wasteId: ids.waste, quantity: 4 }]
    }).expect(201);

    expect(created.body.wasteIssue.referenceNumber).toMatch(/^SME-\d{4}-\d{6}$/);
    expect(created.body.wasteIssue.fulfillmentStatus).toMatchObject({
      name: 'Pendiente'
    });
    expect(created.body.wasteIssue.status).toMatchObject({ name: 'Aprobada' });
    expect(created.body.wasteIssue.details).toHaveLength(1);
    expect(created.body.wasteIssue.details[0]).toMatchObject({
      quantity: '4',
      materialName: `IT WasteIssue Material ${ suffix }`,
      convertedQuantity: '4',
      isSupplied: false,
      fulfillmentStatus: { name: 'Pendiente' }
    });
    const issueId = created.body.wasteIssue.id;
    const edited = await request(app).patch(`/waste-issues/${ issueId }`).send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-101',
      requestDate: '2026-08-11T12:45:00.000Z',
      observations: 'Salida editada antes del surtido',
      details: [{ wasteId: ids.waste, quantity: 4 }]
    }).expect(200);
    const detailId = edited.body.wasteIssue.details[0].id;

    expect(edited.body.wasteIssue.details[0]).toMatchObject({
      maxUnitCost: '25',
      projectConvertedQuantity: null,
      convertedQuantityDifference: null
    });

    const listed = await request(app).get('/waste-issues').query({ start: 0, length: 10 }).expect(200);
    const listedIssue = listed.body.data.find(issue => issue.id === issueId);

    expect(listedIssue).not.toHaveProperty('details');
    await prisma.waste.update({ where: { id: ids.waste }, data: { maxUnitCost: 30 } });
    try {
      const retrieved = await request(app).get(`/waste-issues/${issueId}`).expect(200);
      expect(retrieved.body.wasteIssue.details[0]).toMatchObject({
        maxUnitCost: '25',
        projectConvertedQuantity: null,
        convertedQuantityDifference: null
      });
    } finally {
      await prisma.waste.update({ where: { id: ids.waste }, data: { maxUnitCost: 25 } });
    }
    expect(listedIssue.status).toMatchObject({ name: 'Aprobada' });

    const observationsTerm = 'Salida editada antes del surtido';
    const globalSearch = await request(app)
      .get('/waste-issues')
      .query({ start: 0, length: 10, search: { value: observationsTerm } })
      .expect(200);
    const observationsFilter = await request(app)
      .get('/waste-issues')
      .query({ start: 0, length: 10, observationsSearch: observationsTerm })
      .expect(200);

    expect(globalSearch.body.data).not.toContainEqual(expect.objectContaining({ id: issueId }));
    expect(observationsFilter.body.data).toContainEqual(expect.objectContaining({ id: issueId }));

    const supplied = await request(app).patch(`/waste-issues/${ issueId }/details`).send({
      details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 3.5 }]
    }).expect(200);

    expect(supplied.body.wasteIssue.details[0]).toMatchObject({
      maxUnitCost: '25',
      projectConvertedQuantity: '3.5',
      convertedQuantityDifference: '0.5'
    });

    await request(app).patch(`/waste-issues/${ issueId }/header`).send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-102',
      requestDate: '2026-08-11T13:00:00.000Z',
      observations: 'Encabezado editado después del surtido'
    }).expect(200);

    const rejectedEdit = await request(app).patch(`/waste-issues/${ issueId }`).send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-103',
      requestDate: '2026-08-11T14:00:00.000Z',
      observations: 'No debe aplicarse',
      details: [{ wasteId: ids.waste, quantity: 2 }]
    }).expect(409);
    expect(rejectedEdit.body.code).toBe('WASTE_ISSUE_ALREADY_SUPPLIED_CONFLICT');

    const issue = await prisma.wasteIssue.findUnique({
      where: { id: issueId },
      include: {
        fulfillmentStatus: true,
        details: { include: { fulfillmentStatus: true } }
      }
    });
    const waste = await prisma.waste.findUnique({ where: { id: ids.waste } });
    const movement = await prisma.wasteMovement.findFirst({
      where: { wasteIssueId: issueId },
      include: { details: true }
    });
    expect(issue.fulfillmentStatus.name).toBe('Surtido');
    expect(issue.observations).toBe('Encabezado editado después del surtido');
    expect(issue.details[0].fulfillmentStatus.name).toBe('Surtido');
    expect(Number(issue.details[0].projectConvertedQuantity)).toBe(3.5);
    expect(Number(issue.details[0].convertedQuantityDifference)).toBe(0.5);
    expect(Number(waste.currentStock)).toBe(6);
    expect(movement).toMatchObject({ type: 'ISSUE', details: [expect.objectContaining({ wasteIssueDetailId: detailId })] });
    expect(Number(movement.details[0].quantity)).toBe(-4);

    const listedMovements = await request(app)
      .get('/waste-movements')
      .query({ start: 0, length: 10, wasteId: ids.waste, movementType: 'ISSUE' })
      .expect(200);
    expect(listedMovements.body.data).toContainEqual(expect.objectContaining({
      id: movement.details[0].id,
      type: 'Salida',
      referenceNumber: issue.referenceNumber,
      materialName: `IT WasteIssue Material ${ suffix }`,
      supplierName: `IT WasteIssue Supplier ${ suffix }`,
      unitCost: '25',
      quantity: '-4'
    }));

    const returned = await request(app)
      .patch(`/waste-issues/${ issueId }/details/${ detailId }/returns`)
      .send({ returnQuantity: 1, observations: 'Devolución parcial' })
      .expect(200);
    expect(returned.body.wasteIssueReturn).toMatchObject({
      materialName: `IT WasteIssue Material ${ suffix }`,
      observations: 'Devolución parcial',
      currentTotalReturnedQuantity: '0',
      newTotalReturnedQuantity: '1'
    });
    const wasteAfterReturn = await prisma.waste.findUnique({ where: { id: ids.waste } });
    expect(Number(wasteAfterReturn.currentStock)).toBe(7);
    const returnMovement = await prisma.wasteMovementDetail.findUniqueOrThrow({
      where: { id: returned.body.wasteIssueReturn.movementDetailId },
      include: { cost: true, returnAllocations: { include: { sourceCost: true } } }
    });
    expect(returnMovement.cost).toBeNull();
    expect(returnMovement.returnAllocations).toHaveLength(1);
    const [allocation] = returnMovement.returnAllocations;
    expect(allocation.sourceMovementDetailId).toBe(movement.details[0].id);
    expect(allocation.quantity.toString()).toBe('1');
    expect(allocation.sourceCost.unitCost.toString()).toBe('25');
    const listedReturns = await request(app).get('/waste-movements')
      .query({ wasteId: ids.waste, movementType: 'RETURN' }).expect(200);
    expect(listedReturns.body.data).toContainEqual(expect.objectContaining({ id: returnMovement.id, unitCost: '25' }));

    await request(app)
      .patch(`/waste-issues/${ issueId }/details/${ detailId }/returns`)
      .send({ returnQuantity: 3, observations: 'Devolución total' })
      .expect(200);

    const completedIssue = await prisma.wasteIssue.findUnique({
      where: { id: issueId },
      include: { status: true, fulfillmentStatus: true, details: { include: { fulfillmentStatus: true } } }
    });
    const wasteAfterFullReturn = await prisma.waste.findUnique({ where: { id: ids.waste } });

    expect(completedIssue.fulfillmentStatus.name).toBe('Surtido');
    expect(completedIssue.status.name).toBe('Aprobada');
    expect(completedIssue.details[0].fulfillmentStatus.name).toBe('Surtido');
    expect(Number(completedIssue.details[0].returnedQuantity)).toBe(4);
    expect(Number(wasteAfterFullReturn.currentStock)).toBe(10);

    const rejectedSupply = await request(app).patch(`/waste-issues/${ issueId }/details`).send({
      details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 3.5 }]
    }).expect(409);

    expect(rejectedSupply.body.code).toBe('WASTE_ISSUE_STATE_CONFLICT');
  });

  it('elimina al guardar el detalle registrado que fue retirado durante la edición pendiente', async () => {
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester,
      advisorId: ids.advisor,
      clientId: ids.client,
      departmentId: ids.department,
      projectNumber: 'PR-DELETE',
      requestDate: '2026-08-11T12:30:00.000Z',
      observations: 'Eliminar detalle registrado pendiente',
      details: [
        { wasteId: ids.waste, quantity: 2 },
        { wasteId: ids.secondWaste, quantity: 1 }
      ]
    }).expect(201);
    const issueId = created.body.wasteIssue.id;
    const removedDetail = created.body.wasteIssue.details.find(detail => detail.wasteId === ids.waste);

    const edited = await request(app).patch(`/waste-issues/${ issueId }`).send({
      requesterId: ids.requester,
      advisorId: ids.advisor,
      clientId: ids.client,
      departmentId: ids.department,
      projectNumber: 'PR-DELETE',
      requestDate: '2026-08-11T12:45:00.000Z',
      observations: 'Detalle registrado retirado',
      details: [{ wasteId: ids.secondWaste, quantity: 3 }]
    }).expect(200);

    expect(edited.body.wasteIssue.details).toHaveLength(1);
    expect(edited.body.wasteIssue.details[0]).toMatchObject({
      wasteId: ids.secondWaste,
      quantity: '3'
    });
    expect(await prisma.wasteIssueDetail.findUnique({
      where: { id: removedDetail.id }
    })).toBeNull();
    expect(await prisma.wasteIssueDetail.count({
      where: { wasteIssueId: issueId }
    })).toBe(1);
  });

  it('surte una merma en varias entregas sin duplicar saldos ni corregir una diferencia negativa', async () => {
    const waste = await prisma.waste.create({ data: {
      name: `IT WasteIssue parcial ${suffix}`, supplierId: ids.supplier,
      presentationId: ids.presentation, unitMeasureId: ids.unit,
      base: 1, height: 2, maxUnitCost: 25, currentStock: 10, convertedQuantity: 20
    } });
    ids.partialWaste = waste.id;
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client,
      departmentId: ids.department, projectNumber: 'PR-PARCIAL', requestDate: '2026-08-11T12:30:00.000Z',
      details: [{ wasteId: waste.id, quantity: 2 }]
    }).expect(201);
    const issueId = created.body.wasteIssue.id;
    const detailId = created.body.wasteIssue.details[0].id;
    const supply = (quantityToSupply, expectedSuppliedQuantity) => request(app).patch(`/waste-issues/${issueId}/details`).send({
      details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 5, quantityToSupply, expectedSuppliedQuantity }]
    });

    const first = await supply(0.5, 0).expect(200);
    expect(first.body.wasteIssue.fulfillmentStatus.name).toBe('Surtido parcial');
    expect(first.body.wasteIssue.details[0]).toMatchObject({
      suppliedQuantity: '0.5', isSupplied: false, projectConvertedQuantity: '5', convertedQuantityDifference: '-1'
    });
    expect(Number((await prisma.waste.findUnique({ where: { id: waste.id } })).currentStock)).toBe(9.5);
    expect((await supply(0.5, 0).expect(409)).body.code).toBe('RECORD_VERSION_CONFLICT');
    expect((await supply(2, 0.5).expect(409)).body.code).toBe('ISSUE_SUPPLY_QUANTITY_CONFLICT');
    expect(await prisma.wasteMovement.count({ where: { wasteIssueId: issueId } })).toBe(1);

    const concurrent = await Promise.all([supply(0.5, 0.5), supply(0.5, 0.5)]);
    expect(concurrent.map(response => response.status).sort()).toEqual([200, 409]);
    const completed = await supply(1, 1).expect(200);
    expect(completed.body.wasteIssue.fulfillmentStatus.name).toBe('Surtido');
    const persisted = await prisma.wasteIssueDetail.findUnique({ where: { id: detailId } });
    expect(Number(persisted.suppliedQuantity)).toBe(2);
    expect(persisted.isSupplied).toBe(true);
    expect(Number(persisted.projectConvertedQuantity)).toBe(5);
    expect(Number(persisted.convertedQuantityDifference)).toBe(-1);
    const finalStock = await prisma.waste.findUnique({ where: { id: waste.id } });
    expect(Number(finalStock.currentStock)).toBe(8);
    expect(Number(finalStock.convertedQuantity)).toBe(16);
    expect(await prisma.wasteMovement.count({ where: { wasteIssueId: issueId } })).toBe(3);
  });

  it('permite completar una salida parcial aunque la merma se desactive después de solicitarla', async () => {
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester,
      advisorId: ids.advisor,
      clientId: ids.client,
      departmentId: ids.department,
      projectNumber: 'PR-INACT',
      requestDate: '2026-08-11T12:30:00.000Z',
      details: [
        { wasteId: ids.waste, quantity: 1 },
        { wasteId: ids.secondWaste, quantity: 1 }
      ]
    }).expect(201);
    const issueId = created.body.wasteIssue.id;
    const firstDetail = created.body.wasteIssue.details.find(detail => detail.wasteId === ids.waste);
    const secondDetail = created.body.wasteIssue.details.find(detail => detail.wasteId === ids.secondWaste);

    await request(app).patch(`/waste-issues/${ issueId }/details`).send({
      details: [{ id: firstDetail.id, isSupplied: true, projectConvertedQuantity: 1 }]
    }).expect(200);

    await prisma.waste.update({
      where: { id: ids.secondWaste },
      data: { isActive: false }
    });

    try {
      const rejectedNewIssue = await request(app).post('/waste-issues').send({
        requesterId: ids.requester,
        advisorId: ids.advisor,
        clientId: ids.client,
        departmentId: ids.department,
        projectNumber: 'PR-NEWACT',
        requestDate: '2026-08-11T12:45:00.000Z',
        details: [{ wasteId: ids.secondWaste, quantity: 1 }]
      }).expect(409);

      expect(rejectedNewIssue.body.code).toBe('WASTE_ISSUE_WASTE_UNAVAILABLE');

      const completed = await request(app).patch(`/waste-issues/${ issueId }/details`).send({
        details: [{ id: secondDetail.id, isSupplied: true, projectConvertedQuantity: 1 }]
      }).expect(200);

      expect(completed.body.wasteIssue.fulfillmentStatus).toMatchObject({ name: 'Surtido' });
      expect(completed.body.wasteIssue.details).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: secondDetail.id, isSupplied: true })
      ]));
    } finally {
      await prisma.waste.update({
        where: { id: ids.secondWaste },
        data: { isActive: true }
      });
    }
  });

  it('PIEZA en merma rechaza fracciones al solicitar, surtir y devolver sin efectos parciales', async () => {
    await withPiecePresentation({ prisma, model: 'waste', id: ids.waste }, async () => {
      await prisma.waste.update({ where: { id: ids.waste }, data: { currentStock: 10, convertedQuantity: 20, maxUnitCost: 10, isActive: true } });
      const body = quantity => ({ requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-200', requestDate: '2026-08-11T13:00:00.000Z', details: [{ wasteId: ids.waste, quantity }] });
      const beforeCount = await prisma.wasteIssue.count({ where: { departmentId: ids.department } });
      const invalid = await request(app).post('/waste-issues').send(body(0.5)).expect(409);
      expect(invalid.body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
      expect(await prisma.wasteIssue.count({ where: { departmentId: ids.department } })).toBe(beforeCount);
      const created = (await request(app).post('/waste-issues').send(body(2)).expect(201)).body.wasteIssue;
      const line = created.details[0];
      const supply = quantityToSupply => request(app).patch(`/waste-issues/${created.id}/details`).send({ details: [{ id: line.id, isSupplied: true, quantityToSupply, expectedSuppliedQuantity: 0, projectConvertedQuantity: 4 }] });
      expect((await supply(0.5).expect(409)).body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
      expect(Number((await prisma.wasteIssueDetail.findUnique({ where: { id: line.id } })).suppliedQuantity)).toBe(0);
      expect(await prisma.wasteMovement.count({ where: { wasteIssueId: created.id } })).toBe(0);
      expect(Number((await prisma.waste.findUnique({ where: { id: ids.waste } })).currentStock)).toBe(10);
      await supply(2).expect(200);
      const returning = returnQuantity => request(app).patch(`/waste-issues/${created.id}/details/${line.id}/returns`).send({ returnQuantity });
      expect((await returning(0.5).expect(409)).body.code).toBe('INVENTORY_PIECE_QUANTITY_REQUIRED');
      expect(Number((await prisma.wasteIssueDetail.findUnique({ where: { id: line.id } })).returnedQuantity)).toBe(0);
      expect(Number((await prisma.waste.findUnique({ where: { id: ids.waste } })).currentStock)).toBe(8);
      expect(await prisma.wasteIssueReturn.count({ where: { wasteIssueId: created.id } })).toBe(0);
      const returned = (await returning(2).expect(200)).body.wasteIssueReturn;
      expect(Number(returned.currentTotalReturnedQuantity)).toBe(0);
      expect(Number(returned.newTotalReturnedQuantity)).toBe(2);
      expect(returned.detail.id).toBe(line.id);
      expect(returned).not.toHaveProperty('returnQuantity');
      const saved = await prisma.wasteIssue.findUnique({ where: { id: created.id }, include: { fulfillmentStatus: true } });
      expect(saved.fulfillmentStatus.name).toBe('Surtido');
      expect(Number((await prisma.waste.findUnique({ where: { id: ids.waste } })).currentStock)).toBe(10);
    });
  });

  it('rechaza stock insuficiente y revierte toda la transacción', async () => {
    const before = await prisma.waste.findUnique({ where: { id: ids.waste } });
    const created = await request(app).post('/waste-issues').send({
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'PR-200',
      requestDate: '2026-08-11T13:00:00.000Z',
      details: [{ wasteId: ids.waste, quantity: Number(before.currentStock) + 1 }]
    }).expect(201);
    const issueId = created.body.wasteIssue.id;
    const detailId = created.body.wasteIssue.details[0].id;

    const response = await request(app).patch(`/waste-issues/${ issueId }/details`).send({
      details: [{ id: detailId, isSupplied: true, projectConvertedQuantity: 1 }]
    }).expect(409);

    expect(response.body.code).toBe('WASTE_ISSUE_STOCK_CONFLICT');
    const after = await prisma.waste.findUnique({ where: { id: ids.waste } });
    const issue = await prisma.wasteIssue.findUnique({
      where: { id: issueId },
      include: { fulfillmentStatus: true, details: true }
    });
    const movements = await prisma.wasteMovement.count({
      where: { wasteIssueId: issueId }
    });
    expect(Number(after.currentStock)).toBe(Number(before.currentStock));
    expect(issue.fulfillmentStatus.name).toBe('Pendiente');
    expect(Number(issue.details[0].suppliedQuantity)).toBe(0);
    expect(issue.details[0].isSupplied).toBe(false);
    expect(movements).toBe(0);
  });
  it('registra merma surtida y revierte el alta completa cuando no alcanza el stock', async () => {
    const before = await prisma.waste.findUniqueOrThrow({ where: { id: ids.waste } });
    const body = { requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client, departmentId: ids.department, projectNumber: 'DIRECTO', requestDate: '2026-08-11T12:30:00.000Z', supplyImmediately: true, details: [{ wasteId: ids.waste, quantity: 0.5, projectConvertedQuantity: 1.25 }] };
    try {
      await prisma.waste.update({ where: { id: ids.waste }, data: { currentStock: 1 } });
      const created = await request(app).post('/waste-issues').send(body).expect(201);
      expect(created.body.wasteIssue.fulfillmentStatus).toMatchObject({ name: 'Surtido' });
      const saved = await prisma.wasteIssueDetail.findFirstOrThrow({ where: { wasteIssueId: created.body.wasteIssue.id } });
      expect(Number(saved.suppliedQuantity)).toBe(0.5);
      expect(Number(saved.projectConvertedQuantity)).toBe(1.25);
      expect(Number(saved.convertedQuantityDifference)).toBe(Number(saved.convertedQuantity) - 1.25);
      expect(Number((await prisma.waste.findUniqueOrThrow({ where: { id: ids.waste } })).currentStock)).toBe(0.5);

      await prisma.waste.update({
        where: { id: ids.waste },
        data: { base: 1.5, height: 14.153333 }
      });
      const defaultProjectIssue = await request(app).post('/waste-issues').send({
        ...body,
        details: [{ wasteId: ids.waste, quantity: 0.5 }]
      }).expect(201);
      const defaultProjectDetail = await prisma.wasteIssueDetail.findFirstOrThrow({
        where: { wasteIssueId: defaultProjectIssue.body.wasteIssue.id }
      });
      expect(Number(defaultProjectDetail.convertedQuantity)).toBe(10.615);
      expect(Number(defaultProjectDetail.projectConvertedQuantity)).toBe(10.62);
      expect(Number(defaultProjectDetail.convertedQuantityDifference)).toBe(0);

      const count = await prisma.wasteIssue.count({ where: { createdById: ids.user } });
      await request(app).post('/waste-issues').send({ ...body, details: [{ wasteId: ids.waste, quantity: 1 }] }).expect(409);
      expect(await prisma.wasteIssue.count({ where: { createdById: ids.user } })).toBe(count);
      expect(Number((await prisma.waste.findUniqueOrThrow({ where: { id: ids.waste } })).currentStock)).toBe(0);
      const path = `/waste-issues/${created.body.wasteIssue.id}/details`;
      await request(app).post(path).send({ details: [{ wasteId: ids.waste, quantity: 1 }] }).expect(409);
      const available = await prisma.waste.findUniqueOrThrow({ where: { id: ids.secondWaste } });
      await request(app).post(path).send({ details: [{ wasteId: ids.secondWaste, quantity: 1 }] }).expect(200);
      const expanded = await prisma.wasteIssue.findUniqueOrThrow({
        where: { id: created.body.wasteIssue.id }, include: { details: true, fulfillmentStatus: true }
      });
      expect(expanded.fulfillmentStatus.name).toBe('Surtido parcial');
      expect(expanded.referenceNumber).toBe(created.body.wasteIssue.referenceNumber);
      expect(expanded.details).toHaveLength(2);
      expect(expanded.details.find(row => row.id === saved.id)).toEqual(saved);
      const pending = expanded.details.find(row => row.wasteId === ids.secondWaste);
      expect(Number(pending.suppliedQuantity)).toBe(0);
      const { supplyImmediately: _supply, ...header } = body;
      const edit = {
        ...header, details: [], observations: 'Retiro de merma pendiente',
        removedDetailIds: [pending.id], expectedUpdatedAt: expanded.updatedAt.toISOString()
      };
      await request(app).patch(path.replace(/\/details$/, '')).send({ ...edit, removedDetailIds: [saved.id] }).expect(409);
      const completed = await request(app).patch(path.replace(/\/details$/, '')).send(edit).expect(200);
      expect(completed.body.wasteIssue).toMatchObject({
        fulfillmentStatus: { name: 'Surtido' }, observations: edit.observations
      });
      expect(await prisma.wasteIssueDetail.findMany({ where: { wasteIssueId: expanded.id } })).toEqual([saved]);
      expect(await prisma.waste.findUniqueOrThrow({ where: { id: ids.secondWaste } })).toEqual(available);
    } finally {
      await prisma.waste.update({
        where: { id: ids.waste },
        data: { currentStock: before.currentStock, base: before.base, height: before.height }
      });
    }
  });


  it('recupera la salida de merma y su devolución sin duplicar existencias ni movimientos', async () => {
    const where = { id: ids.waste };
    const stock = async () => Number((await prisma.waste.findUniqueOrThrow({ where })).currentStock);
    const before = await stock();
    const createKey = randomUUID();
    const returnKey = randomUUID();
    const payload = {
      requesterId: ids.requester, advisorId: ids.advisor, clientId: ids.client,
      departmentId: ids.department, projectNumber: 'RECUPERA', requestDate: '2026-08-11T12:30:00.000Z',
      supplyImmediately: true, details: [{ wasteId: ids.waste, quantity: 0.5 }]
    };
    try {
      await prisma.waste.update({ where, data: { currentStock: 1 } });
      const create = () => request(app).post('/waste-issues')
        .set('Idempotency-Key', createKey).send(payload).expect(201);
      const saved = await create();
      const { id, details: [line] } = saved.body.wasteIssue;
      expect((await create()).body).toEqual(saved.body);
      expect(await stock()).toBe(0.5);

      const returnLine = () => request(app).patch(`/waste-issues/${id}/details/${line.id}/returns`)
        .set('Idempotency-Key', returnKey).send({ returnQuantity: 0.5 }).expect(200);
      const returned = await returnLine();
      expect((await returnLine()).body).toEqual(returned.body);
      expect(await stock()).toBe(1);
      expect(await prisma.wasteIssueReturn.count({ where: { wasteIssueId: id } })).toBe(1);
      expect(await prisma.wasteMovement.count({ where: { wasteIssueId: id } })).toBe(2);
    } finally {
      await prisma.waste.update({ where, data: { currentStock: before } });
    }
  });

});
