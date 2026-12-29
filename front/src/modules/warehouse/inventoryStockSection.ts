import { inventoryLabels } from './inventoryDisplay.js';
import { numberText, convertedQuantityText } from '../../shared/utils/formatNumbers.js';
import type { EditorTarget, InventoryField, InventoryResource, Numeric } from './inventory.js';
import type { InventoryFieldSpec, InventoryFormSection } from './inventoryFormTypes.js';

export const inventoryStockSection = (
    resource: InventoryResource,
    { action, row }: EditorTarget,
    {
        quantityStep,
        initialConvertedQuantity,
        unitName,
    }: {
        quantityStep?: number;
        initialConvertedQuantity: Numeric;
        unitName: string;
    },
): InventoryFormSection => {
    const labels = inventoryLabels(resource);
    const isCreating = action === 'create';
    const isStock = action === 'stock' || action === 'add-stock';
    const quantityField: InventoryField =
        action === 'add-stock'
            ? 'quantity'
            : isCreating && resource === 'wastes'
              ? 'initialQuantity'
              : 'newStock';

    return {
        id: 'inventory',
        title: 'Existencias',
        summary: isCreating
            ? [
                  {
                      label: 'Cantidad convertida inicial',
                      value: convertedQuantityText(initialConvertedQuantity, unitName),
                  },
                  ...(resource !== 'wastes'
                      ? [{ label: 'Motivo del movimiento', value: 'Stock inicial' }]
                      : []),
              ]
            : [
                  { label: labels.currentStock, value: numberText(row?.currentStock) },
                  {
                      label: 'Cantidad convertida actual',
                      value: convertedQuantityText(row?.convertedQuantity, unitName),
                  },
              ],
        fields: [
            ...(isCreating || isStock
                ? [
                      {
                          name: quantityField,
                          label:
                              action === 'add-stock'
                                  ? 'Cantidad a agregar'
                                  : isCreating
                                    ? 'Cantidad inicial'
                                    : 'Nuevo stock',
                          type: 'number',
                          step: quantityStep,
                      } satisfies InventoryFieldSpec,
                  ]
                : []),
            {
                name: 'minStock',
                label: labels.minStock,
                type: 'number',
                step: quantityStep,
                isReadOnly: isStock,
            },
            ...(!isStock || row?.maxUnitCost !== undefined
                ? [
                      {
                          name: 'maxUnitCost',
                          label: labels.maxUnitCost,
                          type: 'number',
                          isReadOnly: isStock,
                      } satisfies InventoryFieldSpec,
                  ]
                : []),
            { name: 'isActive', label: labels.isActive, type: 'checkbox', isReadOnly: isStock },
            ...(action === 'stock'
                ? [
                      {
                          name: 'reasonId',
                          label: 'Motivo del ajuste',
                          type: 'lookup',
                      } satisfies InventoryFieldSpec,
                  ]
                : []),
            ...(isCreating || isStock
                ? [
                      {
                          name: 'observations',
                          label: 'Observaciones',
                          type: 'textarea',
                          isWide: true,
                      } satisfies InventoryFieldSpec,
                  ]
                : []),
        ],
    };
};
