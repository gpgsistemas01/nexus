import { inventoryLabels } from './inventoryDisplay.js';
import { getPieceQuantityError, isPiecePresentation } from '@nexus/piece-quantity';
import { materialOfferCreateValidation } from '@nexus/form-validation';
import { calculateConvertedQuantity } from '@nexus/stock-quantity';
import { getLookupArticle } from '../../shared/utils/articleOptions.js';
import { isRecord } from '../../shared/utils/isRecord.js';
import { numberText } from '../../shared/utils/formatNumbers.js';
import { inventoryStockSection } from './inventoryStockSection.js';
import type { EditorTarget, InventoryField, InventoryResource } from './inventory.js';
import type { InventoryFieldSpec, InventoryFormSection } from './inventoryFormTypes.js';
import type { LookupItem } from '../../shared/lookup.js';

const readOnlyField = (
    name: InventoryField,
    label: string,
    displayValue: string,
    isWide = false,
): InventoryFieldSpec => ({ name, label, displayValue, isReadOnly: true, isWide });

export const inventoryOfferSections = (
    resource: Exclude<InventoryResource, 'wastes'>,
    target: EditorTarget,
    options: { article?: LookupItem; initialStock?: string; presentationName?: string },
): InventoryFormSection[] => {
    const { action, row } = target;
    const labels = inventoryLabels(resource);
    const isCreating = action === 'create';
    const quantityStep = isPiecePresentation(
        isCreating ? options.presentationName : row?.presentation,
    )
        ? 1
        : undefined;
    const article = options.article ? getLookupArticle(options.article) : undefined;
    const presentation = isRecord(article?.presentation) ? article.presentation : {};
    const unit = isRecord(article?.unitMeasure) ? article.unitMeasure : {};
    const base = row?.base ?? (article?.base == null ? null : Number(article.base));
    const height = row?.height ?? (article?.height == null ? null : Number(article.height));
    const unitName = row?.unitMeasure ?? String(unit.symbol || unit.name || '—');
    const initialStock = options.initialStock ?? '0';
    const initialConvertedQuantity =
        isCreating &&
        article &&
        !materialOfferCreateValidation.newStock(initialStock) &&
        !getPieceQuantityError(initialStock, options.presentationName)
            ? calculateConvertedQuantity({ quantity: Number(initialStock), base, height })
            : null;

    const identity: InventoryFormSection = {
        id: 'identity',
        title: `${labels.name} y proveedor`,
        fields: isCreating
            ? [
                  { name: 'materialId', label: labels.name, type: 'lookup', isWide: true },
                  { name: 'supplierId', label: 'Proveedor', type: 'lookup', isWide: true },
              ]
            : [
                  readOnlyField('name', labels.name, row?.name ?? '—', true),
                  readOnlyField('supplierId', 'Proveedor', row?.supplierName ?? '—', true),
              ],
    };
    const reference: InventoryFormSection = {
        id: 'reference',
        title: resource === 'consumables' ? 'Datos del consumible' : 'Datos del material',
        fields: [
            readOnlyField(
                'presentationId',
                labels.presentation,
                row?.presentation ?? String(presentation.name ?? '—'),
            ),
            readOnlyField('unitMeasureId', labels.unitMeasure, unitName),
            readOnlyField('base', labels.base, numberText(base)),
            readOnlyField('height', labels.height, numberText(height)),
        ],
    };
    return [
        identity,
        reference,
        inventoryStockSection(resource, target, {
            quantityStep,
            initialConvertedQuantity,
            unitName,
        }),
    ];
};
