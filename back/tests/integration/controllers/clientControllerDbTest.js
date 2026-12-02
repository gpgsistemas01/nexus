import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';

const clientName = `Cliente integración ${Date.now()}-${Math.random().toString(36).slice(2)}`;
const updatedClientName = `${clientName} actualizado`;

let prisma;
let controllers;
let app;

const cleanupClient = async () => {
  await prisma.client.deleteMany({
    where: {
      name: {
        in: [clientName, updatedClientName]
      }
    }
  });
};

describe('clientController database integration', () => {
  beforeAll(async () => {
    [{ prisma }, controllers] = await Promise.all([
      import('../../../src/lib/prisma.js'),
      import('../../../src/controllers/api/sales/clientController.js')
    ]);

    app = createControllerTestApp({
      registerRoutes: (router) => {
        router.get('/clients', controllers.getAllClients);
        router.get('/clients/duplicates', controllers.getDuplicateClients);
        router.get('/clients/:id/merge-preview', controllers.getClientMergePreview);
        router.post('/clients/:id/merge', controllers.confirmClientMerge);
        router.post('/clients', controllers.registerClient);
        router.put('/clients/:id', controllers.editClient);
      }
    });

    await cleanupClient();
  });


  it('guarda, lista y actualiza clientes desde el controller con todos sus servicios', async () => {
    const registerResponse = await request(app)
      .post('/clients')
      .send({ name: `  ${clientName}  `, isActive: true })
      .expect('Content-Type', /json/)
      .expect(200);
    const createdClient = registerResponse.body.client;

    expect(registerResponse.body).toMatchObject({
      client: expect.objectContaining({ id: createdClient.id, name: clientName, isActive: true }),
      code: expect.any(String)
    });

    const listResponse = await request(app)
      .get('/clients')
      .query({ start: 0, length: 10, 'search[value]': clientName })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(listResponse.body).toMatchObject({
      recordsFiltered: 1,
      data: [expect.objectContaining({ id: createdClient.id, name: clientName, isActive: true })]
    });

    const editResponse = await request(app)
      .put(`/clients/${createdClient.id}`)
      .send({ name: updatedClientName, isActive: false })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(editResponse.body).toMatchObject({
      client: expect.objectContaining({ id: createdClient.id, name: updatedClientName, isActive: false }),
      code: expect.any(String)
    });

    await expect(prisma.client.findUnique({
      where: { id: createdClient.id },
      select: { id: true, name: true, isActive: true }
    })).resolves.toEqual({
      id: createdClient.id,
      name: updatedClientName,
      isActive: false
    });
  });

  it('responde con el código y mensaje del error de dominio cuando el cliente no existe', async () => {
    const missingId = '00000000-0000-4000-8000-000000000000';

    const response = await request(app)
      .put(`/clients/${missingId}`)
      .send({ name: 'Cliente inexistente', isActive: true })
      .expect('Content-Type', /json/)
      .expect(404);

    expect(response.body).toEqual({
      code: 'CLIENT_NOT_FOUND',
      message: 'Cliente no encontrado'
    });
  });

  it('revisa y unifica duplicados con auditoría, folios y protección de la vista previa', async () => {
    const suffix = randomUUID().slice(0, 8);
    const names = [`Caso ${suffix} Regulo`, `Caso ${suffix} Régulo`];
    const [source, target] = await prisma.$transaction(async tx => {
      // Simula los dos registros que preceden a la migración de prevención.
      await tx.$executeRaw`ALTER TABLE "Client" DISABLE TRIGGER "Client_guard_name"`;
      const rows = await Promise.all(names.map(name => tx.client.create({ data: { name, legacyNameConflict: true } })));
      await tx.$executeRaw`ALTER TABLE "Client" ENABLE TRIGGER "Client_guard_name"`;
      return rows;
    });
    const person = await prisma.person.create({ data: { fullName: `Persona ${suffix}` } });
    const user = await prisma.user.create({ data: { name: `Merge${suffix}`, password: 'integration-only' } });
    const department = await prisma.department.create({ data: { name: `Área ${suffix}` } });
    const status = await prisma.status.create({ data: { name: `Status ${suffix}` } });
    const fulfillmentStatus = await prisma.fulfillmentStatus.create({ data: { name: `Fulfill ${suffix}` } });
    const header = { clientId: source.id, clientName: source.name, departmentId: department.id,
      departmentName: department.name, advisorId: person.id, advisorName: person.fullName,
      requesterId: person.id, requesterName: person.fullName, statusId: status.id,
      fulfillmentStatusId: fulfillmentStatus.id, projectNumber: '120001', requestDate: new Date() };
    const folios = [`Mat-${suffix}`, `Con-${suffix}`, `Waste-${suffix}`];
    try {
      const material = await prisma.goodsIssue.create({ data: { ...header, referenceNumber: folios[0] } });
      const consumable = await prisma.goodsIssue.create({ data: { ...header, referenceNumber: folios[1],
        type: 'CONSUMABLE', clientName: 'Nombre histórico anterior' } });
      const waste = await prisma.wasteIssue.create({ data: { ...header, referenceNumber: folios[2], createdById: user.id } });
      const listing = await request(app).get('/clients/duplicates').query({ search: suffix }).expect(200);
      expect(listing.body.groups[0]).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: source.id, issues: 3 }), expect.objectContaining({ id: target.id, issues: 0 })
      ]));
      const preview = () => request(app).get(`/clients/${source.id}/merge-preview`).query({ targetId: target.id }).expect(200);
      const confirm = (expectedRevision) => request(app).post(`/clients/${source.id}/merge`)
        .send({ targetId: target.id, expectedRevision, reason: 'Corrección de acento' });
      const first = await preview();
      expect(first.body.counts).toEqual({ materials: 1, consumables: 1, wastes: 1 });
      expect(first.body.issues).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: material.id, before: source.name, after: target.name }),
        expect.objectContaining({ id: consumable.id, after: consumable.clientName })
      ]));
      await prisma.goodsIssue.update({ where: { id: material.id }, data: { updatedAt: new Date(material.updatedAt.getTime() + 1000) } });
      await confirm(first.body.revision).expect(409);
      expect(await prisma.goodsIssue.count({ where: { clientId: source.id } })).toBe(2);
      const reviewed = await preview();
      const { mergeClients } = await import('../../../src/services/sales/clientMergeService.js');
      await expect(mergeClients({ sourceId: source.id, targetId: target.id, expectedRevision: reviewed.body.revision,
        reason: 'Corrección de acento', audit: () => { throw new Error('Auditoría no disponible'); }
      })).rejects.toThrow('Auditoría no disponible');
      expect(await prisma.client.findUnique({ where: { id: source.id } })).not.toBeNull();
      expect(await prisma.wasteIssue.findUnique({ where: { id: waste.id } })).toMatchObject({ clientId: source.id });

      const result = await confirm(reviewed.body.revision).expect(200);
      expect(result.body).toEqual({ code: 'MERGED_CLIENT', moved: 3 });
      expect(await prisma.client.findUnique({ where: { id: source.id } })).toBeNull();
      expect(await prisma.goodsIssue.findUnique({ where: { id: material.id } })).toMatchObject({
        clientId: target.id, clientName: target.name, referenceNumber: material.referenceNumber
      });
      expect(await prisma.goodsIssue.findUnique({ where: { id: consumable.id } })).toMatchObject({
        clientId: target.id, clientName: consumable.clientName
      });
      expect(await prisma.wasteIssue.findUnique({ where: { id: waste.id } })).toMatchObject({
        clientId: target.id, clientName: target.name
      });
      const audits = await prisma.criticalWriteAudit.findMany({ where: { entityId: source.id } });
      expect(audits).toHaveLength(1);
      expect(audits[0].changes).toMatchObject({ reason: 'Corrección de acento',
        source: { id: source.id }, target: { id: target.id } });
      expect(audits[0].changes.folios.map(({ folio }) => folio).sort()).toEqual(folios.sort());
    } finally {
      await prisma.goodsIssue.deleteMany({ where: { referenceNumber: { in: folios } } });
      await prisma.wasteIssue.deleteMany({ where: { referenceNumber: { in: folios } } });
      await prisma.criticalWriteAudit.deleteMany({ where: { entityId: source.id } });
      await prisma.client.deleteMany({ where: { id: { in: [source.id, target.id] } } });
      await prisma.user.delete({ where: { id: user.id } });
      await prisma.person.delete({ where: { id: person.id } });
      await prisma.department.delete({ where: { id: department.id } });
      await prisma.status.delete({ where: { id: status.id } });
      await prisma.fulfillmentStatus.delete({ where: { id: fulfillmentStatus.id } });
    }
  });

  it('busca con o sin acentos y rechaza altas simultáneas y nombres que colisionan al editar', async () => {
    const originalName = `${clientName} Peña`;
    const equivalentName = `${clientName.toUpperCase().replace('INTEGRACIÓN', 'INTEGRACION')}   PEN\u0303A`;
    const distinctName = `${clientName} Pena`;
    const createdIds = [];

    try {
      const concurrent = await Promise.all([originalName, equivalentName].map(name =>
        request(app).post('/clients').send({ name, isActive: false })
      ));
      createdIds.push(...concurrent.filter(result => result.status === 200).map(result => result.body.client.id));
      expect(concurrent.map(result => result.status).sort()).toEqual([200, 409]);
      expect(concurrent.find(result => result.status === 409).body.code).toBe('CLIENT_NAME_CONFLICT');
      const originalId = createdIds[0];

      const distinct = await request(app).post('/clients').send({ name: distinctName, isActive: true }).expect(200);
      createdIds.push(distinct.body.client.id);
      const list = await request(app).get('/clients').query({ 'search[value]': equivalentName }).expect(200);
      expect(list.body.recordsFiltered).toBe(1);
      expect(list.body.data[0]).toMatchObject({ id: originalId, isActive: false });
      expect(list.body.data[0].name).toBe(concurrent.find(result => result.status === 200).body.client.name);
      expect(list.body.data[0]).not.toHaveProperty('nameKey');

      const rejectedEdit = await request(app).put(`/clients/${distinct.body.client.id}`)
        .send({ name: originalName, isActive: true, expectedVersion: distinct.body.client.version }).expect(409);
      expect(rejectedEdit.body.code).toBe('CLIENT_NAME_CONFLICT');
      const original = await prisma.client.findUniqueOrThrow({ where: { id: originalId } });
      await request(app).put(`/clients/${originalId}`)
        .send({ name: originalName, isActive: true, expectedVersion: original.version }).expect(200);
      expect(await prisma.client.findUnique({ where: { id: distinct.body.client.id } }))
        .toMatchObject({ name: distinctName, version: distinct.body.client.version });
    } finally {
      await prisma.client.deleteMany({ where: { id: { in: createdIds } } });
    }
  });
});
