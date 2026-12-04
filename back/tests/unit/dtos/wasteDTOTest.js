import { describe, expect, it } from 'vitest';

import {
  createWasteDtoForEdit,
  createWasteDtoForRegister,
  createWasteDtoForStockAddition,
  createWasteDtoForStockAdjustment
} from '../../../src/dtos/wasteDTO.js';

describe('wasteDTO', () => {
  it('ignora el nombre enviado al editar porque procede del material vinculado', () => {
    expect(createWasteDtoForEdit({
      name: 'Nombre no confiable',
      minStock: 2,
      maxUnitCost: 15.5,
      isActive: true,
      weightKg: 9,
      coneWeightKg: 1,
      totalWeightKg: 10
    })).toEqual({
      minStock: 2,
      maxUnitCost: 15.5,
      isActive: true
    });
  });

  it('omite el nombre enviado al registrar; el servicio lo deriva del material vinculado', () => {
    expect(createWasteDtoForRegister({
      name: 'Nombre no confiable',
      materialId: 'material-1',
      supplierId: 'supplier-1',
      base: 2,
      height: 3,
      minStock: 1,
      maxUnitCost: 10,
      isActive: true,
      initialQuantity: 4,
      coneWeightKg: 0.25,
      totalWeightKg: 1.5,
      referenceRollTotalWeightKg: 2.25,
      sampleLengthM: '999',
      sampleNetWeightKg: '999',
      weightKg: '999',
      newStock: 999,
      quantity: 999,
      reasonId: 'reason-1'
    })).toEqual({
      materialId: 'material-1', supplierId: 'supplier-1',
      base: 2, height: 3, minStock: 1, maxUnitCost: 10, isActive: true, initialQuantity: 4,
      coneWeightKg: 0.25, totalWeightKg: 1.5, referenceRollTotalWeightKg: 2.25
    });
  });

  it('normaliza las observaciones igual en ajustes y adiciones de stock', () => {
    expect(createWasteDtoForStockAdjustment({
      newStock: 8,
      reasonId: 'reason-1',
      observations: '  Conteo físico  '
    })).toEqual({
      newStock: 8,
      reasonId: 'reason-1',
      observations: 'Conteo físico'
    });
    expect(createWasteDtoForStockAddition({
      quantity: 3,
      observations: '  Recepción adicional  '
    })).toEqual({
      quantity: 3,
      observations: 'Recepción adicional'
    });
  });
});
