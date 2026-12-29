import { wasteValidation } from '@nexus/form-validation';
import { getPieceQuantityError, isPiecePresentation } from '@nexus/piece-quantity';
import { calculateConvertedQuantity } from '@nexus/stock-quantity';
import { isRollPresentation } from '@nexus/waste-measurements';
import { isRecord } from '../../shared/utils/isRecord.js';
import { numberText } from '../../shared/utils/formatNumbers.js';
import { inventoryLabels } from './inventoryDisplay.js';
import { inventoryStockSection } from './inventoryStockSection.js';
import type { EditorTarget } from './inventory.js';
import type {
    InventoryFieldSpec,
    InventoryFormSection,
    InventorySummaryItem,
} from './inventoryFormTypes.js';
import type { LookupItem } from '../../shared/lookup.js';
import type { previewWaste } from './formModel.js';

export const wasteFormSections = (
    target: EditorTarget,
    preview: ReturnType<typeof previewWaste>,
    {
        template,
        hasSupplier,
        initialStock = '0',
    }: {
        template?: LookupItem;
        hasSupplier: boolean;
        initialStock?: string;
    },
): InventoryFormSection[] => {
    const { action, row } = target;
    const labels = inventoryLabels('wastes');
    const isCreating = action === 'create';
    const isRoll = isCreating ? preview.isRoll : isRollPresentation(row?.presentation);
    const origin = template?.data;
    const presentation =
        row?.presentation ??
        (isRecord(origin?.presentation) ? String(origin.presentation.name ?? '') : '');
    const unitName =
        row?.unitMeasure ??
        (isRecord(origin?.unitMeasure)
            ? String(origin.unitMeasure.symbol || origin.unitMeasure.name || '')
            : '');
    const quantityStep = isPiecePresentation(presentation) ? 1 : undefined;

    const identity: InventoryFormSection = {
        id: 'identity',
        title: 'Merma y proveedor',
        fields: isCreating
            ? [
                  { name: 'supplierId', label: 'Proveedor', type: 'lookup', isWide: true },
                  {
                      name: 'materialId',
                      label: 'Material de referencia del proveedor',
                      type: 'lookup',
                      isWide: true,
                      isDisabled: !hasSupplier,
                      hint: hasSupplier
                          ? 'El nombre de la merma se toma del material seleccionado.'
                          : 'Selecciona primero un proveedor.',
                  },
              ]
            : [
                  { name: 'name', label: labels.name, isReadOnly: true, isWide: true },
                  {
                      name: 'supplierId',
                      label: 'Proveedor',
                      isReadOnly: true,
                      isWide: true,
                      displayValue: row?.supplierName,
                  },
              ],
    };
    const fields: InventoryFieldSpec[] = [
        {
            name: 'presentationId',
            label: labels.presentation,
            isReadOnly: true,
            displayValue: presentation || '—',
        },
        {
            name: 'unitMeasureId',
            label: labels.unitMeasure,
            isReadOnly: true,
            displayValue: unitName || '—',
        },
    ];
    const summary: InventorySummaryItem[] = [];

    if (isRoll) {
        if (isCreating || row?.referenceRollTotalWeightKg != null) {
            fields.push({
                name: 'referenceRollTotalWeightKg',
                label: 'Peso del rollo completo de origen con cono (kg)',
                type: 'number',
                isWide: true,
                isReadOnly: !isCreating,
                displayValue: isCreating ? undefined : String(row?.referenceRollTotalWeightKg),
                hint: isCreating ? 'Usa el peso del rollo de origen con el mismo cono.' : undefined,
            });
        }

        fields.push(
            {
                name: 'coneWeightKg',
                label: 'Peso del cono de la merma (kg)',
                type: 'number',
                isReadOnly: !isCreating,
                displayValue: isCreating ? undefined : String(row?.coneWeightKg ?? ''),
            },
            {
                name: 'totalWeightKg',
                label: 'Peso de la merma con cono (kg)',
                type: 'number',
                isReadOnly: !isCreating,
                displayValue: isCreating ? undefined : String(row?.totalWeightKg ?? ''),
            },
        );

        if (isCreating && origin) {
            summary.push(
                {
                    label: 'Base del material de origen (m)',
                    value: numberText(origin.base == null ? null : Number(origin.base)),
                },
                {
                    label: 'Altura del material de origen (m)',
                    value: numberText(origin.height == null ? null : Number(origin.height)),
                },
            );
        }

        summary.push({
            label: 'Peso neto de la merma (kg)',
            value: numberText(isCreating ? preview.weightKg : row?.weightKg),
        });
    }

    if (
        !isCreating &&
        row?.referenceRollTotalWeightKg == null &&
        (row?.sampleLengthM != null || row?.sampleNetWeightKg != null)
    ) {
        summary.push(
            { label: 'Largo histórico de referencia (m)', value: numberText(row.sampleLengthM) },
            {
                label: 'Peso neto histórico de referencia (kg)',
                value: numberText(row.sampleNetWeightKg),
            },
        );
    }

    fields.push(
        ...(['base', 'height'] as const).map((name): InventoryFieldSpec => ({
            name,
            label: labels[name],
            type: 'number',
            isReadOnly: !isCreating || !origin || isRoll,
            hint: isCreating
                ? isRoll
                    ? 'Se calcula con los pesos y el material de origen.'
                    : 'Medida en metros.'
                : undefined,
            ...(isCreating && isRoll ? { displayValue: String(preview[name] ?? '') } : {}),
        })),
    );

    const initialConvertedQuantity =
        isCreating &&
        origin &&
        !wasteValidation.initialQuantity(initialStock) &&
        !getPieceQuantityError(initialStock, presentation) &&
        !wasteValidation.base(preview.base) &&
        !wasteValidation.height(preview.height)
            ? calculateConvertedQuantity({
                  quantity: initialStock,
                  base: preview.base,
                  height: preview.height,
              })
            : null;

    return [
        identity,
        { id: 'reference', title: 'Datos de la merma', fields, summary },
        inventoryStockSection('wastes', target, {
            quantityStep,
            initialConvertedQuantity,
            unitName,
        }),
    ];
};
