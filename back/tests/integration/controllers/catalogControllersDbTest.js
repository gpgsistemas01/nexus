import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';

const testSuffix = Math.random().toString(36).slice(2, 8);
const names = {
  department: `IT Department ${testSuffix}`,
  role: `IT Role ${testSuffix}`,
  presentation: `IT Presentation ${testSuffix}`,
  unit: `IT Unit ${testSuffix}`,
  managedUnit: `IT MU ${testSuffix}`,
  unitSymbol: `iu${testSuffix.slice(-4)}`,
  status: `IT Status ${testSuffix}`,
  reason: `IT Reason ${testSuffix}`
};

let prisma;
let app;

const cleanupCatalogs = async () => {
  await prisma.material.deleteMany({ where: { name: { startsWith: 'IT Catalog Material ', endsWith: testSuffix } } });
  await prisma.stockAdjustmentReason.deleteMany({ where: { name: { startsWith: 'IT Reason ' } } });
  await prisma.fulfillmentStatus.deleteMany({ where: { name: { startsWith: 'IT Status ' } } });
  await prisma.unitMeasure.deleteMany({
    where: {
      OR: [
        { name: { startsWith: 'IT Unit ', mode: 'insensitive' } },
        { name: { startsWith: 'IT MU ', mode: 'insensitive' } },
        { name: { startsWith: 'IT Managed Unit ', mode: 'insensitive' } }
      ]
    }
  });
  await prisma.presentation.deleteMany({ where: { name: { startsWith: 'IT Presentation ', mode: 'insensitive' } } });
  await prisma.role.deleteMany({ where: { name: { startsWith: 'IT Role ' } } });
  await prisma.department.deleteMany({ where: { name: { startsWith: 'IT Department ' } } });
};

describe('catalog controllers database integration', () => {
  beforeAll(async () => {
    const [
      prismaModule,
      department,
      role,
      presentation,
      unit,
      status,
      reason,
      catalog,
      catalogValidations,
      validatorMiddleware
    ] = await Promise.all([
      import('../../../src/lib/prisma.js'),
      import('../../../src/controllers/api/admin/departmentController.js'),
      import('../../../src/controllers/api/admin/roleController.js'),
      import('../../../src/controllers/api/warehouse/presentationController.js'),
      import('../../../src/controllers/api/warehouse/unitMeasureController.js'),
      import('../../../src/controllers/api/warehouse/fulfillmentStatusController.js'),
      import('../../../src/controllers/api/warehouse/reasonController.js'),
      import('../../../src/controllers/api/admin/catalogController.js'),
      import('../../../src/validators/forms/catalogValidations.js'),
      import('../../../src/middleware/validatorMiddleware.js')
    ]);
    prisma = prismaModule.prisma;
    app = createControllerTestApp({
      registerRoutes: (router) => {
        router.get('/departments', department.getAllDepartments);
        router.get('/roles', role.getAllRoles);
        router.get('/presentations', presentation.getAllPresentations);
        router.get('/units', unit.getAllUnitMeasures);
        router.get('/statuses', status.getAllFulfillmentStatuses);
        router.get('/reasons', reason.getAllReasons);
        router.get(
          '/managed/:catalog',
          catalog.getAllCatalogEntries
        );
        router.post(
          '/managed/:catalog',
          catalogValidations.catalogEntryValidation,
          validatorMiddleware.validate,
          catalog.registerCatalogEntry
        );
        router.put(
          '/managed/:catalog/:id',
          catalogValidations.catalogEntryEditValidation,
          validatorMiddleware.validate,
          catalog.editCatalogEntry
        );
        router.delete('/managed/materials/:id', catalog.removeMaterialCatalogEntry);
        router.get('/managed/materials/barcode-directory', catalog.getMaterialBarcodeDirectory);
      }
    });

    await cleanupCatalogs();
  });

  afterAll(async () => {
    await cleanupCatalogs();
  });

  it('consulta SKU de artículos y de ofertas activas y usa una sola etiqueta para cada consumible', async () => {
    const articleName = `IT Catalog Material Código ${testSuffix}`;
    const presentation = await prisma.presentation.create({ data: { name: `IT Presentation SKU ${testSuffix}` } });
    const unit = await prisma.unitMeasure.create({ data: { name: `IT SKU ${testSuffix}`, symbol: names.unitSymbol } });
    const article = await prisma.material.create({ data: {
      name: articleName, sku: `ANT-${testSuffix}`, presentationId: presentation.id, unitMeasureId: unit.id
    } });
    const consumable = await prisma.material.create({ data: {
      name: `IT Catalog Consumible Código ${testSuffix}`, type: 'CONSUMABLE',
      presentationId: presentation.id, unitMeasureId: unit.id
    } });
    const providers = [];
    try {
      for (const [index, name] of ['Activo', 'Oferta inactiva', 'Proveedor inactivo'].entries()) {
        providers.push(await prisma.supplier.create({ data: {
          code: `${testSuffix}${index}`, codeNumber: index + 1, tradeName: `${name} ${testSuffix}`,
          legalName: `${name} ${testSuffix}`, isActive: index !== 2,
          materials: { create: [
            { materialId: article.id, isActive: index !== 1, currentStock: 2 },
            { materialId: consumable.id, currentStock: 1 }
          ] }
        } }));
      }
      const path = '/managed/materials/barcode-directory';
      const articles = await request(app).get(path).query({ scope: 'articles', search: articleName }).expect(200);
      expect(articles.body.data).toMatchObject([{ sku: article.internalSku, name: articleName, supplier: null }]);
      expect(article.internalSku).toMatch(/^NX-ART-\d{6,}$/);

      const offers = await request(app).get(path).query({ type: 'MATERIAL', search: articleName }).expect(200);
      expect(offers.body.data).toMatchObject([{ sku: expect.stringMatching(/^NX-INV-\d{6,}$/), supplier: providers[0].tradeName }]);
      const filtered = await request(app).get(path).query({ search: articleName, supplier: 'desconocido' }).expect(200);
      expect(filtered.body.data).toEqual([]);
      const consumableQuery = { type: 'CONSUMABLE', search: consumable.name };
      const purchases = await request(app).get(path).query({ ...consumableQuery, scope: 'articles' }).expect(200);
      const issues = await request(app).get(path).query({ ...consumableQuery, scope: 'offers' }).expect(200);
      expect(purchases.body.data).toMatchObject([{ id: consumable.id, sku: consumable.internalSku, supplier: null }]);
      expect(issues.body.data).toEqual(purchases.body.data);
      const mixed = await request(app).get(path).query({ search: testSuffix, supplier: providers[0].tradeName }).expect(200);
      expect(mixed.body.data).toEqual([...offers.body.data, ...purchases.body.data]);
      const articleOffers = await request(app).get(path).query({ articleId: article.id }).expect(200);
      expect(articleOffers.body.data).toEqual(offers.body.data);
      const articleCodes = await request(app).get(path).query({ scope: 'articles', articleId: article.id }).expect(200);
      expect(articleCodes.body.data).toEqual(articles.body.data);
      await request(app).get(path).query({ articleId: 'inválido' }).expect(400);
      const offerPrefix = offers.body.data[0].sku.slice(0, -1).toLowerCase();
      const matchingOffer = await request(app).get(path).query({ sku: offerPrefix, supplier: providers[0].tradeName }).expect(200);
      expect(matchingOffer.body.data).toEqual(offers.body.data);
      const matchingConsumable = await request(app).get(path).query({ sku: consumable.internalSku }).expect(200);
      expect(matchingConsumable.body.data).toEqual(purchases.body.data);
      for (const sku of [article.internalSku, article.sku, 'NX-INV-%']) {
        const unmatched = await request(app).get(path).query({ sku, search: testSuffix }).expect(200);
        expect(unmatched.body.data).toEqual([]);
      }
      await request(app).get(path).query({ sku: 'X'.repeat(33) }).expect(400);
      const onlyConsumables = await request(app).get(path).query({ search: testSuffix, supplier: 'desconocido' }).expect(200);
      expect(onlyConsumables.body.data).toEqual(purchases.body.data);
      await request(app).get(path).query({ scope: 'articles', supplier: 'indebido' }).expect(400);
      await request(app).get(path).query({ scope: 'invalid' }).expect(400);

      await prisma.material.update({ where: { id: article.id }, data: { name: `IT Catalog Material Corregido ${testSuffix}` } });
      const after = await request(app).get(path).query({ type: 'MATERIAL', supplier: providers[0].tradeName }).expect(200);
      expect(after.body.data).toMatchObject([{ sku: offers.body.data[0].sku }]);
      const persisted = await prisma.material.findUnique({ where: { id: article.id }, include: { supplierMaterials: true } });
      expect(persisted).toMatchObject({ sku: article.sku, internalSku: article.internalSku });
      expect(persisted.supplierMaterials.map(row => Number(row.currentStock))).toEqual([2, 2, 2]);
    } finally {
      await prisma.supplierMaterial.deleteMany({ where: { materialId: { in: [article.id, consumable.id] } } });
      await prisma.supplier.deleteMany({ where: { id: { in: providers.map(provider => provider.id) } } });
      await prisma.material.deleteMany({ where: { id: { in: [article.id, consumable.id] } } });
      await prisma.presentation.delete({ where: { id: presentation.id } });
      await prisma.unitMeasure.delete({ where: { id: unit.id } });
    }
  });

  it('guarda catálogos en DATABASE_TEST_URL y los lee desde sus controllers', async () => {
    const department = await prisma.department.create({ data: { name: names.department } });
    const presentation = await prisma.presentation.create({ data: { name: names.presentation } });
    const unit = await prisma.unitMeasure.create({
      data: { name: names.unit, symbol: names.unitSymbol }
    });
    await prisma.role.create({ data: { name: names.role } });
    await prisma.fulfillmentStatus.create({ data: { name: names.status } });
    await prisma.stockAdjustmentReason.create({ data: { name: names.reason } });

    const cases = [
      ['/departments', names.department, { id: department.id, name: names.department }],
      ['/roles', names.role, { name: names.role }],
      ['/presentations', names.presentation, { id: presentation.id, name: names.presentation }],
      ['/units', names.unit, { id: unit.id, name: names.unit, symbol: names.unitSymbol }],
      ['/statuses', names.status, { name: names.status }],
      ['/reasons', names.reason, { name: names.reason }]
    ];

    for (const [path, search, expected] of cases) {
      const response = await request(app)
        .get(path)
        .query({ 'search[value]': search })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toMatchObject({
        recordsFiltered: 1,
        data: [expect.objectContaining(expected)]
      });
    }
  });

  it('crea, consulta y edita un catálogo administrable mediante el flujo compartido', async () => {
    const created = await request(app)
      .post('/managed/unit-measures')
      .send({
        name: names.managedUnit,
        symbol: names.unitSymbol,
        isActive: true,
        unexpected: 'discarded'
      })
      .expect('Content-Type', /json/)
      .expect(201);

    expect(created.body).toMatchObject({
      code: 'CREATED_CATALOG_ENTRY',
      data: { name: names.managedUnit.toUpperCase(), symbol: names.unitSymbol, isActive: true }
    });

    const listed = await request(app)
      .get('/managed/unit-measures')
      .query({ 'search[value]': names.managedUnit })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(listed.body).toMatchObject({
      recordsTotal: expect.any(Number),
      recordsFiltered: 1,
      data: [expect.objectContaining({
        id: created.body.data.id,
        name: names.managedUnit.toUpperCase(),
        isActive: true
      })]
    });

    const updatedName = `${ names.managedUnit } v2`;
    await request(app)
      .put(`/managed/unit-measures/${ created.body.data.id }`)
      .send({ name: updatedName, symbol: names.unitSymbol, isActive: false, expectedVersion: listed.body.data[0].version })
      .expect('Content-Type', /json/)
      .expect(200)
      .expect(response => {
        expect(response.body).toMatchObject({
          code: 'UPDATED_CATALOG_ENTRY',
          data: { id: created.body.data.id, name: updatedName.toUpperCase(), isActive: false }
        });
      });

    await expect(prisma.unitMeasure.findUnique({
      where: { id: created.body.data.id }
    })).resolves.toMatchObject({
      name: updatedName.toUpperCase(),
      symbol: names.unitSymbol,
      isActive: false
    });
  });

  it('acota páginas HTTP y conserva el resto de registros para la página siguiente (CP-INT-PAG-001)', async () => {
    const prefix = `IT Page ${testSuffix} `;
    const rows = Array.from({ length: 101 }, (_, index) => ({ name: `${prefix}${String(index).padStart(3, '0')}` }));
    try {
      await prisma.presentation.createMany({ data: rows });
      const before = await prisma.presentation.findMany({ where: { name: { startsWith: prefix } }, orderBy: { name: 'asc' } });
      const first = await request(app).get('/managed/presentations')
        .query({ start: 0, length: 1000000, search: prefix }).expect(200);
      expect(first.body.recordsFiltered).toBe(101);
      expect(first.body.data.map(row => row.name)).toEqual(rows.slice(0, 100).map(row => row.name));
      const next = await request(app).get('/managed/presentations')
        .query({ start: 100, length: 1000000, search: prefix }).expect(200);
      expect(next.body.data.map(row => row.name)).toEqual([rows[100].name]);
      const countsOnly = await request(app).get('/managed/presentations')
        .query({ length: 0, search: prefix }).expect(200);
      expect(countsOnly.body).toMatchObject({ data: [], recordsFiltered: 101 });
      const after = await prisma.presentation.findMany({ where: { name: { startsWith: prefix } }, orderBy: { name: 'asc' } });
      expect(after).toEqual(before);
    } finally {
      await prisma.presentation.deleteMany({ where: { name: { startsWith: prefix } } });
    }
  });

  it('normaliza texto plano y descarta campos ajenos en alta y edición (CP-INT-VAL-006)', async () => {
    const name = `IT Presentation O'Brien & ${testSuffix}`;
    const created = await request(app).post('/managed/presentations').send({
      name: `  ${name}  `, isActive: 'true', id: 'caller-id', version: 999,
      key: 'caller-key', roleId: 'caller-role', unexpected: { nested: true }
    }).expect(201);
    const id = created.body.data.id;
    const before = await prisma.presentation.findUniqueOrThrow({ where: { id } });
    expect(before).toMatchObject({ name: name.toUpperCase(), isActive: true, version: 0 });
    expect(id).not.toBe('caller-id');
    expect(before.name).not.toContain('&#');

    await request(app).put(`/managed/presentations/${id}`).send({
      name: ` ${name} v2 `, isActive: 'false', expectedVersion: before.version,
      id: 'replacement-id', version: 999, key: 'changed-key'
    }).expect(200);
    const after = await prisma.presentation.findUniqueOrThrow({ where: { id } });
    expect(after).toMatchObject({ id, name: `${name} v2`.toUpperCase(), isActive: false, version: 1 });

    const searched = await request(app).get('/managed/presentations')
      .query({ search: "' OR 1=1 --" }).expect(200);
    expect(searched.body).toMatchObject({ data: [], recordsFiltered: 0 });
    expect(await prisma.presentation.findUniqueOrThrow({ where: { id } })).toEqual(after);
  });

  it.each(['__proto__', 'constructor', 'toString'])('rechaza catálogo heredado %s sin acceder a otro modelo (CP-INT-VAL-006)', async catalog => {
    const before = await prisma.presentation.findMany({ orderBy: { id: 'asc' } });
    await request(app).post(`/managed/${catalog}`).send({ name: 'No permitido', isActive: true })
      .expect(404).expect(response => expect(response.body.code).toBe('CATALOG_NOT_FOUND'));
    expect(await prisma.presentation.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
  });

  it('conserva el límite de caracteres Unicode sin medir unidades UTF-16 (CP-INT-VAL-006)', async () => {
    const name = '🙂'.repeat(50);
    let id;
    try {
      const response = await request(app).post('/managed/presentations').send({ name, isActive: true }).expect(201);
      id = response.body.data.id;
      expect(await prisma.presentation.findUniqueOrThrow({ where: { id } })).toMatchObject({ name });
    } finally {
      if (id) await prisma.presentation.delete({ where: { id } });
    }
  });

  it.each([
    ['<script>alert(1)</script>', 'NAME_INVALID_FORMAT'],
    ['Texto\u0000oculto', 'NAME_INVALID_FORMAT'],
    [{ name: 'Objeto inesperado' }, 'NAME_INVALID_TYPE']
  ])('rechaza nombre %j sin persistir en alta ni edición (CP-INT-VAL-006)', async (name, code) => {
    const entry = await prisma.presentation.create({ data: { name: `${names.presentation} security` } });
    try {
      const before = await prisma.presentation.findMany({ orderBy: { id: 'asc' } });
      for (const method of ['post', 'put']) {
        const path = `/managed/presentations${method === 'put' ? `/${entry.id}` : ''}`;
        const response = await request(app)[method](path).send({
          name, isActive: true, expectedVersion: entry.version
        }).expect(400);
        expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR', errors: { name: { code } } });
        expect(await prisma.presentation.findMany({ orderBy: { id: 'asc' } })).toEqual(before);
      }
    } finally {
      await prisma.presentation.delete({ where: { id: entry.id } });
    }
  });

  it('rechaza el payload antes de persistir cuando excede el límite del catálogo', async () => {
    await request(app)
      .post('/managed/unit-measures')
      .send({ name: 'x'.repeat(21), symbol: names.unitSymbol, isActive: true })
      .expect('Content-Type', /json/)
      .expect(400)
      .expect(response => {
        expect(response.body).toMatchObject({
          code: 'VALIDATION_ERROR',
          errors: {
            name: { code: 'NAME_TOO_LONG', meta: { value: 20 } }
          }
        });
      });

    await expect(prisma.unitMeasure.count({
      where: { name: 'x'.repeat(21) }
    })).resolves.toBe(0);
  });


  it('combina filtros en Artículos antes de paginar y contar (CP-INT-CAT-MAT-002)', async () => {
    const [presentation, otherPresentation, unit, otherUnit] = await Promise.all([
      prisma.presentation.create({ data: { name: `AF P ${testSuffix}`, isActive: false } }),
      prisma.presentation.create({ data: { name: `AF Q ${testSuffix}` } }),
      prisma.unitMeasure.create({ data: { name: `AF U ${testSuffix}`, symbol: 'm' } }),
      prisma.unitMeasure.create({ data: { name: `AF V ${testSuffix}`, symbol: 'kg' } })
    ]);
    const prefix = `AF ${testSuffix}`;
    try {
      await prisma.material.createMany({ data: [
        { name: `${prefix} A` },
        { name: `${prefix} B` },
        { name: `${prefix} C` },
        { name: `${prefix} D`, type: 'MATERIAL' },
        { name: `${prefix} E`, presentationId: otherPresentation.id },
        { name: `${prefix} F`, unitMeasureId: otherUnit.id },
        { name: `Otra familia ${testSuffix}` }
      ].map(row => ({ type: 'CONSUMABLE', presentationId: presentation.id, unitMeasureId: unit.id, ...row })) });
      const total = await prisma.material.count();
      const filters = { search: prefix.toLowerCase(), type: 'CONSUMABLE', presentationId: presentation.id, unitMeasureId: unit.id };
      const secondPage = await request(app).get('/managed/materials')
        .query({ ...filters, start: 1, length: 1 }).expect(200);
      expect(secondPage.body).toMatchObject({ recordsTotal: total, recordsFiltered: 3, data: [{ name: `${prefix} B` }] });
      for (const query of [{ type: 'OTRO' }, { presentationId: 'no-es-id' }, { unitMeasureId: ['a', 'b'] }]) {
        await request(app).get('/managed/materials').query(query).expect(400)
          .expect(response => expect(response.body.code).toBe('CATALOG_FILTER_INVALID'));
      }
    } finally {
      await prisma.material.deleteMany({ where: { presentationId: { in: [presentation.id, otherPresentation.id] } } });
      await prisma.presentation.deleteMany({ where: { id: { in: [presentation.id, otherPresentation.id] } } });
      await prisma.unitMeasure.deleteMany({ where: { id: { in: [unit.id, otherUnit.id] } } });
    }
  });

  it.each(['MATERIAL', 'CONSUMABLE'])('edita todos los datos de %s sin proveedor y protege la identidad después de vincularlo', async type => {
    const unit = await prisma.unitMeasure.create({ data: { name: `IT Unit ${testSuffix}`, symbol: `c${type.slice(0,1)}${testSuffix}` } });
    const presentation = await prisma.presentation.upsert({ where: { name: `IT Presentation ${testSuffix}` }, update: {}, create: { name: `IT Presentation ${testSuffix}` } });
    const input = { name: `IT Catalog Material ${type} ${testSuffix}`, type, presentationId: presentation.id, unitMeasureId: unit.id, base: type === 'MATERIAL' ? 2 : null, height: type === 'MATERIAL' ? 3 : null, minStock: 0, supplierId: 'ignored', newStock: 999, currentStock: 999, maxUnitCost: 999 };
    const created = await request(app).post('/managed/materials').send(input).expect(201);
    const id = created.body.data.id;
    const savedSku = created.body.data.internalSku;
    expect(savedSku).toMatch(/^NX-ART-\d{6,}$/);
    const directory = await request(app).get('/managed/materials/barcode-directory')
      .query({ scope: 'articles', articleId: id }).expect(200);
    expect(directory.body.data).toMatchObject([{ id, sku: savedSku, generatedSku: savedSku }]);
    await request(app).put(`/managed/presentations/${presentation.id}`)
      .send({ name: 'Nueva presentación', isActive: true, expectedVersion: presentation.version }).expect(409)
      .expect(response => expect(response.body.code).toBe('CATALOG_MEASUREMENT_IN_USE'));
    await request(app).put(`/managed/unit-measures/${unit.id}`)
      .send({ name: unit.name, symbol: 'NUEVO', isActive: true, expectedVersion: unit.version }).expect(409)
      .expect(response => expect(response.body.code).toBe('CATALOG_MEASUREMENT_IN_USE'));
    expect(created.body.data).toMatchObject({ name: input.name, type, version: 0, presentationId: presentation.id, unitMeasureId: unit.id });
    expect(await prisma.supplierMaterial.count({ where: { materialId: id } })).toBe(0);
    expect(await prisma.stockAdjustmentDetail.count({ where: { materialId: id } })).toBe(0);
    const list = await request(app).get('/managed/materials').query({ search: input.name, length: 1 }).expect(200);
    expect(list.body.recordsFiltered).toBe(1);
    expect(list.body.data.map(row => row.id)).toEqual([id]);
    expect(list.body.data[0]).not.toHaveProperty('isActive');
    expect(list.body.data[0]).not.toHaveProperty('supplier');
    const updated = await request(app).put(`/managed/materials/${id}`).send({ name: `IT Catalog Material ${type} edit ${testSuffix}`, minStock: 4, expectedVersion: 0, type: type === 'MATERIAL' ? 'CONSUMABLE' : 'MATERIAL', base: 99, height: 99, currentStock: 999 }).expect(200);
    expect(updated.body.data).toMatchObject({ type: type === 'MATERIAL' ? 'CONSUMABLE' : 'MATERIAL', version: 1, presentationId: presentation.id, unitMeasureId: unit.id });
    expect(updated.body.data).not.toHaveProperty('minStock');
    expect(updated.body.data.base === null ? null : Number(updated.body.data.base)).toBe(99);
    await request(app).put(`/managed/materials/${id}`).send({ name: input.name, minStock: 8, expectedVersion: 0 }).expect(409);
    const before = await prisma.material.count();
    for (const changes of [{ type: 'INVALID' }, { base: 1, height: null }, { presentationId: 'bad-id' }]) {
      await request(app).post('/managed/materials').send({ ...input, ...changes }).expect(400);
    }
    expect(await prisma.material.count()).toBe(before);
    const supplier = await prisma.supplier.create({ data: { codeNumber: Date.now() % 100000000, code: `${type[0]}${testSuffix}`, legalName: 'IT Catalog Supplier', tradeName: 'IT Catalog Supplier' } });
    await prisma.supplierMaterial.create({ data: { materialId: id, supplierId: supplier.id } });
    await request(app).delete(`/managed/materials/${id}`).expect(409)
      .expect(response => expect(response.body.code).toBe('MATERIAL_CATALOG_DELETE_CONFLICT'));
    const linked = await request(app).get('/managed/materials').query({ search: updated.body.data.name }).expect(200);
    expect(linked.body.data[0]._count.supplierMaterials).toBe(1);
    await request(app).put(`/managed/materials/${id}`).send({ name: updated.body.data.name, minStock: 5, type, base: 10, height: 10, expectedVersion: 1 }).expect(409);
    await request(app).put(`/managed/materials/${id}`).send({ name: updated.body.data.name, minStock: 5, expectedVersion: 1 }).expect(200);
    const protectedMaterial = await prisma.material.findUniqueOrThrow({ where: { id } });
    expect(Number(protectedMaterial.base)).toBe(99);
    expect(protectedMaterial.type).toBe(updated.body.data.type);
    const relation = await prisma.supplierMaterial.findUniqueOrThrow({ where: { supplierId_materialId: { materialId: id, supplierId: supplier.id } } });
    expect(Number(relation.minStock)).toBe(0);
    await prisma.supplierMaterial.deleteMany({ where: { materialId: id } });
    await prisma.supplier.delete({ where: { id: supplier.id } });
    await request(app).delete(`/managed/materials/${id}`).expect(200)
      .expect(response => expect(response.body).toEqual({ code: 'DELETED_CATALOG_ENTRY', data: { id } }));
    expect(await prisma.material.findUnique({ where: { id } })).toBeNull();
  });
});
