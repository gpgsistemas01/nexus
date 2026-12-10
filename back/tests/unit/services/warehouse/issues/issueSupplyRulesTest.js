import { describe, expect, it } from 'vitest';
import {
    buildInitialIssueSupplyDetails,
    resolveIssueSupplyChange
} from '../../../../../src/services/warehouse/issues/issueSupplyRules.js';
import { resolveGoodsIssueDetailFulfillmentStatusName } from '../../../../../src/services/warehouse/goodsIssues/goodsIssueFulfillmentRules.js';
import { recordedConvertedQuantityDifference } from '../../../../../src/shared/inventory/stockQuantity.js';

const current = { quantity: 2, convertedQuantity: 200, suppliedQuantity: null, isSupplied: false };
const requested = { isSupplied: true, projectConvertedQuantity: 250, quantityToSupply: 0.5, expectedSuppliedQuantity: 0 };

describe('surtido por entregas y cantidad de proyecto independiente', () => {
    it('usa la conversión redondeada como proyecto por defecto al surtir en el alta', () => {
        expect(buildInitialIssueSupplyDetails([
            { id: 'default-project', quantity: 2, convertedQuantity: 10.615 },
            { id: 'entered-project', quantity: 2, convertedQuantity: 10.615, projectConvertedQuantity: 10.7 }
        ])).toMatchObject([
            { projectConvertedQuantity: 10.62 },
            { projectConvertedQuantity: 10.7 }
        ]);
    });

    it('reconcilia diferencias calculadas y conserva las que no resultan de la fórmula anterior', () => {
        expect(recordedConvertedQuantityDifference(10.615, 10.62, -0.005)).toBe(0);
        expect(recordedConvertedQuantityDifference(10.615, 10.62, -1)).toBe(-1);
        expect(recordedConvertedQuantityDifference(10.615, null, null)).toBeNull();
    });
    it.each([[10.62, 0], [10.70, -0.08], [10.614, 0.01]])(
        'compara valores redondeados en la diferencia de proyecto %s', (project, difference) => {
            const result = resolveIssueSupplyChange({
                current: { ...current, convertedQuantity: 10.615 },
                requested: { ...requested, projectConvertedQuantity: project }
            });
            expect(result.data.convertedQuantityDifference).toBe(difference);
        }
    );
    it.each(['material', 'waste'])('valida el surtido de PIEZA con la presentación persistida de %s', relation => {
        const persisted = { ...current, [relation]: { presentation: { name: 'PIEZA' } } };
        expect(() => resolveIssueSupplyChange({ current: persisted, requested }))
            .toThrow(expect.objectContaining({ code: 'INVENTORY_PIECE_QUANTITY_REQUIRED' }));
        expect(resolveIssueSupplyChange({ current: persisted, requested: { ...requested, quantityToSupply: 1 } }))
            .toMatchObject({ quantityToSupply: 1, data: { suppliedQuantity: 1, projectConvertedQuantity: 250 } });
    });
    it('descuenta sólo la entrega y conserva el proyecto y su diferencia negativa', () => {
        const change = resolveIssueSupplyChange({ current, requested });
        expect(change).toEqual({ quantityToSupply: 0.5, data: {
            suppliedQuantity: 0.5, isSupplied: false,
            projectConvertedQuantity: 250, convertedQuantityDifference: -50
        } });
        expect(resolveGoodsIssueDetailFulfillmentStatusName(change.data)).toBe('Surtido parcial');
        expect(current.suppliedQuantity).toBeNull();
    });

    it('acumula la última entrega y completa sólo al cubrir lo solicitado', () => {
        const change = resolveIssueSupplyChange({
            current: { ...current, suppliedQuantity: 1.5 },
            requested: { ...requested, expectedSuppliedQuantity: 1.5 }
        });
        expect(change.data).toMatchObject({ suppliedQuantity: 2, isSupplied: true, projectConvertedQuantity: 250 });
        expect(resolveGoodsIssueDetailFulfillmentStatusName(change.data)).toBe('Surtido');
    });

    it.each([0, -1, 2.01, NaN])('rechaza cantidad a surtir %s fuera del saldo', quantityToSupply => {
        expect(() => resolveIssueSupplyChange({ current, requested: { ...requested, quantityToSupply } }))
            .toThrow(expect.objectContaining({ code: 'ISSUE_SUPPLY_QUANTITY_CONFLICT' }));
    });

    it('rechaza la captura anterior antes de repetir una entrega parcial', () => {
        expect(() => resolveIssueSupplyChange({ current: { ...current, suppliedQuantity: 0.5 }, requested }))
            .toThrow(expect.objectContaining({ code: 'RECORD_VERSION_CONFLICT' }));
    });

    it('conserva la entrega del pendiente para clientes sin cantidad explícita', () => {
        expect(resolveIssueSupplyChange({
            current: { ...current, suppliedQuantity: 0.5 },
            requested: { isSupplied: true, projectConvertedQuantity: 250 }
        })).toMatchObject({ quantityToSupply: 1.5, data: { suppliedQuantity: 2, isSupplied: true } });
    });

    it('no genera entregas para detalles sin seleccionar ni completos de un cliente anterior', () => {
        expect(resolveIssueSupplyChange({ current, requested: { ...requested, isSupplied: false } })).toBeNull();
        expect(resolveIssueSupplyChange({
            current: { ...current, suppliedQuantity: 2, isSupplied: true },
            requested: { isSupplied: true, projectConvertedQuantity: 250 }
        })).toMatchObject({ quantityToSupply: 0 });
    });
});
