import { describe, expect, it, vi } from 'vitest';
import { updateSupplierMaterialStock } from '../../../../../src/services/warehouse/materials/supplierMaterialStockService.js';

describe('existencias de la relación material–proveedor', () => {
  it('descuenta ambas cantidades atómicamente incluso al agotar un consumible', async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ materialId: 'material', supplierId: 'supplier', currentStock: 0, maxUnitCost: 10 }]);
    const balances = await updateSupplierMaterialStock({
      tx: { $queryRaw: queryRaw }, movementType: 'ISSUE',
      grouped: new Map([['material:supplier', 1]]),
      supplierMaterialsByKey: new Map([['material:supplier', { materialId: 'material', supplierId: 'supplier', maxUnitCost: 10, material: { base: null, height: null } }]])
    });
    expect(balances.get('material:supplier')).toEqual({ previousStock: 1, newStock: 0, maxUnitCost: 10 });
    expect(queryRaw.mock.calls[0][0].values).toEqual(['material', 'supplier', -1, null]);
    expect(queryRaw.mock.calls[0][0].sql).toContain('nexus_material_stock_conversion');
  });

  it('rechaza stock insuficiente con el error de dominio y la identidad del artículo', async () => {
    await expect(updateSupplierMaterialStock({
      tx: { $queryRaw: vi.fn().mockResolvedValue([]) }, movementType: 'ISSUE',
      grouped: new Map([['material:supplier', 4]]),
      supplierMaterialsByKey: new Map([['material:supplier', { materialId: 'material', supplierId: 'supplier', maxUnitCost: 10, material: { name: 'Lona', base: 1.5, height: 20 } }]])
    })).rejects.toMatchObject({ code: 'GOODS_ISSUE_INSUFFICIENT_STOCK', statusCode: 409, meta: { materialId: 'material', supplierId: 'supplier', requestedQuantity: 4 } });
  });

  it.each([null, 0])('rechaza surtir cuando el costo actual de almacén es %j sin cambiar stock', async maxUnitCost => {
    const queryRaw = vi.fn();
    await expect(updateSupplierMaterialStock({
      tx: { $queryRaw: queryRaw }, movementType: 'ISSUE', grouped: new Map([['material:supplier', 1]]),
      supplierMaterialsByKey: new Map([['material:supplier', { materialId: 'material', supplierId: 'supplier', maxUnitCost, material: { name: 'Lona' } }]])
    })).rejects.toMatchObject({ code: 'GOODS_ISSUE_MISSING_MAX_UNIT_COST' });
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
