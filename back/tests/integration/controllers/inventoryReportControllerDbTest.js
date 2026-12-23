import { ROLE_KEYS } from '../../../src/constants/roles.js';
import { DEPARTMENT_KEYS } from '../../../src/constants/departments.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { readSheet } from 'read-excel-file/node';
import { Workbook } from '@sheetkit/node';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';

const suffix = randomUUID().slice(0, 8);
const materialCount = 5005;
const ids = {};
const offers = [];
let prisma;
let app;
let adminCookie;
let deniedCookie;
let previousSecret;

const readReport = async (query, { path = '/reports/inventory/excel', sheet = 'Inventario' } = {}) => {
  const response = await request(app).get(path).set('Cookie', adminCookie).query(query)
    .buffer(true).parse((res, callback) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    }).expect(200);
  const rows = await readSheet(response.body, sheet);
  return { response, rows };
};

describe('exportación paginada de inventario', () => {
  beforeAll(async () => {
    previousSecret = process.env.JWT_SECRET_ACCESS;
    process.env.JWT_SECRET_ACCESS = randomUUID();
    prisma = (await import('../../../src/lib/prisma.js')).prisma;
    const router = (await import('../../../src/routes/api/warehouse/reportApiRoute.js')).default;
    const consumables = (await import('../../../src/routes/api/warehouse/consumableApiRoute.js')).default;
    const adminReports = (await import('../../../src/routes/api/admin/reportApiRoute.js')).default;
    const salesReports = (await import('../../../src/routes/api/sales/reportApiRoute.js')).default;
    app = createControllerTestApp({ registerRoutes: app => {
      app.use(cookieParser());
      app.use('/reports', router);
      app.use('/consumables', consumables);
      app.use('/admin-reports', adminReports);
      app.use('/sales-reports', salesReports);
    } });
    const role = await prisma.role.upsert({ where: { name: 'Administrador del sistema' }, update: {}, create: { name: 'Administrador del sistema', key: ROLE_KEYS.SYSTEM_ADMIN } });
    const department = await prisma.department.upsert({ where: { name: 'SISTEMAS' }, update: {}, create: { name: 'SISTEMAS', key: DEPARTMENT_KEYS.SYSTEMS } });
    ids.admin = (await prisma.user.create({ data: { name: `IT STREAM A ${suffix}`, password: 'integration-only',
      accesses: { create: { roleId: role.id, departmentId: department.id } } } })).id;
    ids.deniedRole = (await prisma.role.create({ data: { name: `IT STREAM Denied ${suffix}` } })).id;
    ids.denied = (await prisma.user.create({ data: { name: `IT STREAM D ${suffix}`, password: 'integration-only',
      accesses: { create: { roleId: ids.deniedRole, departmentId: department.id } } } })).id;
    adminCookie = `accessToken=${jwt.sign({ id: ids.admin }, process.env.JWT_SECRET_ACCESS, { expiresIn: '10m' })}`;
    deniedCookie = `accessToken=${jwt.sign({ id: ids.denied }, process.env.JWT_SECRET_ACCESS, { expiresIn: '10m' })}`;
    ids.presentation = (await prisma.presentation.create({ data: { name: `IT STREAM ${suffix}` } })).id;
    ids.unit = (await prisma.unitMeasure.create({ data: { name: `IT STREAM ${suffix}`, symbol: 'm²' } })).id;
    ids.supplier = (await prisma.supplier.create({ data: { codeNumber: Date.now() % 100000000,
      code: suffix, tradeName: `IT STREAM ${suffix}`, legalName: `IT STREAM ${suffix}` } })).id;
    const materials = Array.from({ length: materialCount }, (_, index) => {
      const id = randomUUID();
      const type = index % 2 ? 'CONSUMABLE' : 'MATERIAL';
      offers.push({ id: randomUUID(), materialId: id, supplierId: ids.supplier,
        currentStock: index >= materialCount - 2 ? 0 : index + 1,
        convertedQuantity: index >= materialCount - 2 ? 0 : index + 0.5,
        minStock: 3, maxUnitCost: 1.234567, isActive: index < materialCount - 4, type, base: index + 0.25 });
      return { id, name: `IT STREAM ${suffix}`, base: index + 0.25, height: 2,
        presentationId: ids.presentation, unitMeasureId: ids.unit, type };
    });
    await prisma.material.createMany({ data: materials });
    await prisma.supplierMaterial.createMany({ data: offers.map(({ type, base, ...offer }) => offer) });
  });

  afterAll(async () => {
    if (ids.supplier) await prisma.supplierMaterial.deleteMany({ where: { supplierId: ids.supplier } });
    if (ids.presentation) await prisma.material.deleteMany({ where: { presentationId: ids.presentation } });
    if (ids.supplier) await prisma.supplier.delete({ where: { id: ids.supplier } });
    if (ids.presentation) await prisma.presentation.delete({ where: { id: ids.presentation } });
    if (ids.unit) await prisma.unitMeasure.delete({ where: { id: ids.unit } });
    const userIds = [ids.admin, ids.denied].filter(Boolean);
    await prisma.userRoleDepartment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (ids.deniedRole) await prisma.role.delete({ where: { id: ids.deniedRole } });
    if (previousSecret === undefined) delete process.env.JWT_SECRET_ACCESS;
    else process.env.JWT_SECRET_ACCESS = previousSecret;
  });

  it('exporta más de un bloque sin omitir ni repetir nombres iguales, y no modifica existencias', async () => {
    const before = await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier }, orderBy: { id: 'asc' } });
    const { response, rows } = await readReport({ search: suffix });
    const expected = offers.filter(row => row.isActive || row.currentStock !== 0).sort((a, b) => a.id.localeCompare(b.id));

    expect(rows[0]).toEqual(['Proveedor', 'Material', 'Base', 'Altura', 'Stock actual', 'Stock mínimo', 'Presentación', 'Conversión', 'Unidad', 'Costo unitario']);
    expect(rows.slice(1).map(row => row[4])).toEqual(expected.map(row => row.currentStock));
    expect(rows.slice(1).map(row => row[2])).toEqual(expected.map(row => row.base));
    expect(rows[1][9]).toBe(1.234567);
    expect(response.headers['content-disposition']).toContain('reporte_inventario_materiales');
    expect(await prisma.supplierMaterial.findMany({ where: { supplierId: ids.supplier }, orderBy: { id: 'asc' } })).toEqual(before);
  });

  it.each(['active', 'inStock'])('conserva el alcance %s, el tipo y el orden descendente por medida', async inventoryScope => {
    const type = inventoryScope === 'active' ? 'CONSUMABLE' : undefined;
    const { rows } = await readReport({ search: suffix, inventoryScope, type,
      'order[0][column]': 1, 'order[0][dir]': 'desc' });
    const expected = offers.filter(row => (inventoryScope === 'active' ? row.isActive : row.currentStock !== 0)
      && (!type || row.type === type)).sort((a, b) => b.base - a.base);
    expect(rows.slice(1).map(row => row[2])).toEqual(expected.map(row => row.base));
  });

  it('pagina y exporta un saldo por consumible, con totales de proveedores y ofertas activos', async () => {
    const name = `Resumen consumibles ${suffix}`;
    const articleIds = Array.from({ length: 3 }, () => randomUUID());
    const supplierIds = Array.from({ length: 3 }, () => randomUUID());
    try {
      await prisma.material.createMany({ data: articleIds.map((id, index) => ({
        id, name: `${name} ${index + 1}`, type: 'CONSUMABLE',
        presentationId: ids.presentation, unitMeasureId: ids.unit
      })) });
      await prisma.supplier.createMany({ data: supplierIds.map((id, index) => ({
        id, codeNumber: 1900000000 + index, code: `R${index}${suffix.slice(0, 5)}`,
        tradeName: `Proveedor resumen ${index} ${suffix}`, legalName: `Legal resumen ${index} ${suffix}`,
        isActive: index !== 2
      })) });
      await prisma.supplierMaterial.createMany({ data: [
        [articleIds[0], ids.supplier, 7, 2, 8, true],
        [articleIds[0], supplierIds[0], 4, 3, 9, true],
        [articleIds[0], supplierIds[1], 50, 10, 45, false],
        [articleIds[0], supplierIds[2], 80, 11, 80, true],
        [articleIds[1], ids.supplier, 0, 1, 5, true],
        [articleIds[2], supplierIds[1], 60, 10, 50, false]
      ].map(([materialId, supplierId, currentStock, minStock, maxUnitCost, isActive]) => ({
        materialId, supplierId, currentStock, minStock, maxUnitCost, isActive, convertedQuantity: currentStock
      })) });

      const list = (start, length) => request(app).get('/consumables').set('Cookie', adminCookie)
        .query({ context: 'summary', search: name, start, length }).expect(200);
      const first = (await list(0, 1)).body;
      expect(first.recordsFiltered).toBe(3);
      expect(first.data).toHaveLength(1);
      expect(first.data[0]).toMatchObject({ id: articleIds[0], currentStock: '11', minStock: '5', maxUnitCost: '9', isActive: true });
      expect(first.data[0]).not.toHaveProperty('supplier');
      const rest = (await list(1, 2)).body;
      expect(rest.data.map(row => [row.id, Number(row.currentStock), row.isActive]))
        .toEqual([[articleIds[1], 0, true], [articleIds[2], 0, false]]);

      const { rows } = await readReport({ context: 'summary', type: 'CONSUMABLE', search: name, inventoryScope: 'inStock' });
      expect(rows).toHaveLength(2);
      expect(rows[0]).not.toContain('Proveedor');
      expect(rows[0]).toContain('Costo máximo unitario');
      expect(rows[1].slice(0, 5)).toEqual([`${name} 1`, null, null, 11, 5]);
      expect(rows[1].at(-1)).toBe(9);
    } finally {
      await prisma.supplierMaterial.deleteMany({ where: { materialId: { in: articleIds } } });
      await prisma.material.deleteMany({ where: { id: { in: articleIds } } });
      await prisma.supplier.deleteMany({ where: { id: { in: supplierIds } } });
    }
  });

  it('conserva encabezados para una búsqueda sin resultados', async () => {
    const { rows } = await readReport({ search: `not-found-${suffix}` });
    expect(rows).toHaveLength(1);
  });

  it('conserva el saldo del corte entre bloques y consulta el nuevo saldo en la siguiente descarga', async () => {
    const { readInventorySnapshot, findWarehouseReportRows } = await import('../../../src/services/warehouse/reportService.js');
    const offer = offers.at(-3);
    const query = { search: suffix, inventoryScope: 'inStock', orderBy: 'base' };
    const startedAt = Date.now();
    try {
      const lastRow = await readInventorySnapshot(async tx => {
        const rows = findWarehouseReportRows(query, tx);
        expect((await rows.next()).done).toBe(false);
        await prisma.supplierMaterial.update({ where: { id: offer.id }, data: { currentStock: offer.currentStock + 1 } });
        return (await Array.fromAsync(rows)).at(-1);
      });
      expect(lastRow.base).toBe(offer.base);
      expect(lastRow.currentStock).toBe(offer.currentStock);

      const { response, rows } = await readReport({ search: suffix, inventoryScope: 'inStock', 'order[0][column]': 1 });
      expect(rows.at(-1)[4]).toBe(offer.currentStock + 1);
      expect(response.headers['cache-control']).toBe('private, no-store');
      const properties = (await Workbook.openBuffer(response.body)).getDocProps();
      expect(properties.title).toBe('Existencias actuales — Inventario');
      expect(Date.parse(properties.created)).toBeGreaterThanOrEqual(startedAt);
      expect(Date.parse(properties.created)).toBeLessThanOrEqual(Date.now());
    } finally {
      await prisma.supplierMaterial.update({ where: { id: offer.id }, data: { currentStock: offer.currentStock } });
    }
  });

  it('mantiene autenticación y autorización antes de generar un archivo', async () => {
    await request(app).get('/reports/inventory/excel').expect(401);
    await request(app).get('/reports/inventory/excel').set('Cookie', deniedCookie).expect(403);
  });

  it.each([
    ['user', '/admin-reports/users/excel', 'Usuarios', 'name', ['Usuario', 'Persona', 'Rol', 'Área']],
    ['person', '/admin-reports/persons/excel', 'Personas', 'fullName', ['Nombre', 'Área', 'Rol']],
    ['client', '/sales-reports/clients/excel', 'Clientes', 'name', ['Nombre']]
  ])('exporta %s cruzando el límite de bloque sin versiones ni pérdida de filas', async (model, path, sheet, nameField, headers) => {
    const prefix = `IT Catalog Export ${model} ${suffix}`;
    const data = Array.from({ length: 5001 }, (_, index) => ({
      id: randomUUID(),
      [nameField]: `${prefix} ${String(index).padStart(5, '0')}`,
      ...(model === 'user' && { password: 'integration-only' })
    }));
    const where = { [nameField]: { startsWith: prefix } };
    try {
      await prisma[model].createMany({ data });
      const { rows } = await readReport({ search: prefix }, { path, sheet });

      expect(rows[0]).toEqual(headers);
      expect(rows.slice(1).map(row => row[0])).toEqual(data.map(row => row[nameField]));
      expect(rows.every(row => row.length === headers.length)).toBe(true);
      expect(await prisma[model].count({ where })).toBe(data.length);
    } finally {
      await prisma[model].deleteMany({ where });
    }
  });
});
