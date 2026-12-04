import type { InventoryResource } from './inventory.js';
import { MAX_UNIT_COST_LABEL } from '../../shared/ui/inventoryLabels.js';
import {
    ARTICLE_IMPORT_RESOURCE,
    INVENTORY_IMPORT_MODES,
    INVENTORY_IMPORT_STATUSES,
    INVENTORY_IMPORT_ROW_ACTIONS,
} from '@nexus/inventory-imports';

export type InventoryImportResource = InventoryResource | typeof ARTICLE_IMPORT_RESOURCE;

export type InventoryImportMode =
    (typeof INVENTORY_IMPORT_MODES)[keyof typeof INVENTORY_IMPORT_MODES];

export const isInventoryImportMode = (value: unknown): value is InventoryImportMode =>
    Object.values(INVENTORY_IMPORT_MODES).some((mode) => mode === value);

export type ImportValue = string | number | boolean | null;
export interface InventoryImportRow {
    row: number;
    id: string | null;
    name: string;
    action: (typeof INVENTORY_IMPORT_ROW_ACTIONS)[keyof typeof INVENTORY_IMPORT_ROW_ACTIONS];
    before: Record<string, ImportValue> | null;
    after: Record<string, ImportValue> | null;
    details: Record<string, ImportValue>;
    errors: { column: string; message: string; code: string }[];
    warnings: string[];
}
export interface InventoryImportPreview {
    summary: {
        total: number;
        creates: number;
        updates: number;
        unchanged: number;
        skipped?: number;
        errors: number;
    };
    rows: InventoryImportRow[];
}
export interface InventoryImportResult extends InventoryImportPreview {
    adjustment?: { id: string; referenceNumber: string };
}
export interface InventoryImportBatch {
    id: string;
    version: number;
    resource: InventoryImportResource;
    mode: InventoryImportMode;
    status: (typeof INVENTORY_IMPORT_STATUSES)[keyof typeof INVENTORY_IMPORT_STATUSES];
    filename: string;
    expiresAt: string;
    preview: InventoryImportPreview | null;
    result: InventoryImportResult | null;
}
export interface PendingInventoryImport {
    id: string;
    expectedVersion: number;
    operationId: string;
}

export const IMPORT_FIELD_LABELS: Record<string, string> = {
    sourceMaterial: 'Material de referencia',
    name: 'Nombre',
    type: 'Tipo',
    minStock: 'Stock mínimo',
    maxUnitCost: MAX_UNIT_COST_LABEL,
    isActive: 'Activo',
    supplier: 'Proveedor',
    supplierCode: 'Código del proveedor',
    presentation: 'Presentación',
    unit: 'Unidad',
    base: 'Base (m)',
    height: 'Altura (m)',
    initialQuantity: 'Cantidad inicial',
    coneWeightKg: 'Cono (kg)',
    totalWeightKg: 'Merma con cono (kg)',
    referenceRollTotalWeightKg: 'Peso del rollo completo de origen con cono (kg)',
    weightKg: 'Peso neto (kg)',
    observations: 'Observaciones',
    currentStock: 'Stock por presentación',
    convertedQuantity: 'Cantidad convertida',
    difference: 'Diferencia de stock',
    reason: 'Motivo',
    adjustmentReference: 'Folio del ajuste',
};
