import { beforeEach, describe, expect, it, vi } from 'vitest';

const findSupplierMaterialsSnapshot = vi.fn();
const tx = {
    material: { findMany: vi.fn() },
    supplierMaterial: { groupBy: vi.fn() }
};

vi.mock('../../../../../src/services/warehouse/materials/supplierMaterialService.js', () => ({
    findSupplierMaterialsSnapshot
}));

vi.mock('../../../../../src/repository/warehouse/stockLockRepository.js', () => ({
    lockMaterialIdentities: vi.fn(),
    lockSupplierMaterialsForIssue: vi.fn(({ pairs }) => pairs)
}));

const { buildGoodsIssueDetails } = await import('../../../../../src/services/warehouse/goodsIssues/goodsIssueHelpers.js');

const detail = {
    materialId: 'material-1',
    supplierId: 'supplier-1',
    quantity: 2
};

const supplierMaterial = {
    id: 'supplier-material-1',
    isActive: true,
    maxUnitCost: 10,
    material: {
        id: 'material-1',
        type: 'MATERIAL',
        name: 'Material',
        base: null,
        height: null,
        presentation: { id: 'presentation-1' }
    },
    supplier: {
        id: 'supplier-1',
        tradeName: 'Proveedor',
        isActive: true
    }
};

const mockStock = (inventory = supplierMaterial) => {
    findSupplierMaterialsSnapshot.mockResolvedValue([inventory]);
    tx.material.findMany.mockResolvedValue([inventory.material]);
    tx.supplierMaterial.groupBy.mockResolvedValue([{
        materialId: inventory.material.id, _max: { maxUnitCost: inventory.maxUnitCost }
    }]);
};

describe('buildGoodsIssueDetails', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockStock();
    });

    it.each(['MATERIAL', 'CONSUMABLE'])('rechaza fracciones de PIEZA en %s aunque el request declare ROLLO', async type => {
        mockStock({
            ...supplierMaterial, material: { ...supplierMaterial.material, type, presentation: { name: 'PIEZA' } }
        });
        await expect(buildGoodsIssueDetails({ tx, details: [{ ...detail, quantity: 1.5, presentation: { name: 'ROLLO' } }], type }))
            .rejects.toMatchObject({ code: 'INVENTORY_PIECE_QUANTITY_REQUIRED' });
    });

    it.each([
        ['material', { isActive: false }, 'MATERIAL_INACTIVE_CONFLICT'],
        ['proveedor', { supplier: { ...supplierMaterial.supplier, isActive: false } }, 'SUPPLIER_INACTIVE_CONFLICT']
    ])('rechaza un %s inactivo en detalles nuevos', async (_resource, override, code) => {
        mockStock({
            ...supplierMaterial,
            ...override
        });

        await expect(buildGoodsIssueDetails({ tx, details: [detail] }))
            .rejects.toMatchObject({ code });
    });

    it.each([
        ['MATERIAL', 'CONSUMABLE'],
        ['CONSUMABLE', 'MATERIAL']
    ])('rechaza detalles de %s cuando el inventario pertenece al otro tipo', async (contextType, type) => {
        mockStock({
            ...supplierMaterial, material: { ...supplierMaterial.material, type }
        });
        await expect(buildGoodsIssueDetails({ tx, details: [detail], type: contextType }))
            .rejects.toMatchObject({ code: 'MATERIAL_NOT_FOUND' });
    });

    it('acepta consumibles en su propio contexto', async () => {
        mockStock({
            ...supplierMaterial, material: { ...supplierMaterial.material, type: 'CONSUMABLE' }
        });
        await expect(buildGoodsIssueDetails({ tx, details: [detail], type: 'CONSUMABLE' }))
            .resolves.toEqual([expect.objectContaining({ supplierId: null, materialType: 'CONSUMABLE' })]);
    });

    it.each(['MATERIAL', 'CONSUMABLE'])('rechaza costos ausentes o no positivos en %s y conserva el costo de almacén', async type => {
        for (const maxUnitCost of [null, undefined, 0, '0.000000', -1]) {
            mockStock({
                ...supplierMaterial, maxUnitCost, material: { ...supplierMaterial.material, type }
            });
            await expect(buildGoodsIssueDetails({ tx, details: [{ ...detail, maxUnitCost: 99 }], type }))
                .rejects.toMatchObject({ code: 'GOODS_ISSUE_MISSING_MAX_UNIT_COST', statusCode: 409 });
        }
        mockStock({
            ...supplierMaterial, maxUnitCost: '0.000001', material: { ...supplierMaterial.material, type }
        });
        await expect(buildGoodsIssueDetails({ tx, details: [{ ...detail, maxUnitCost: 99 }], type }))
            .resolves.toEqual([expect.objectContaining({ maxUnitCost: '0.000001' })]);
    });

    it('construye el detalle cuando material y proveedor están activos', async () => {
        await expect(buildGoodsIssueDetails({ tx, details: [detail] })).resolves.toEqual([
            expect.objectContaining({
                materialId: 'material-1',
                supplierId: 'supplier-1',
                quantity: 2,
                materialName: 'Material',
                maxUnitCost: 10
            })
        ]);
    });
});
