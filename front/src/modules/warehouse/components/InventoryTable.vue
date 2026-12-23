<script setup lang="ts">
import { computed, ref } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { VChip } from 'vuetify/components/VChip';
import { VDialog } from 'vuetify/components/VDialog';
import { VCard, VCardTitle, VCardText, VCardActions } from 'vuetify/components/VCard';
import ServerTable from '../../../shared/components/ServerTable.vue';
import { useTableQuery } from '../../../shared/composables/useTableQuery.js';
import StateBadge from '../../../shared/components/StateBadge.vue';
import {
    numberText,
    currencyText,
    quantityWithTwoDecimalsText,
} from '../../../shared/utils/formatNumbers.js';
import InventoryRowActions from './InventoryRowActions.vue';
import { inventoryHeaders, INVENTORY_SORT_COLUMNS } from '../inventoryTable.js';
import type {
    EditorTarget,
    InventoryPermissions,
    InventoryQuery,
    InventoryResource,
    InventoryRow,
} from '../inventory.js';

const props = defineProps<{
    rows: InventoryRow[];
    permissions: InventoryPermissions;
    resource: InventoryResource;
    isLoading: boolean;
    total: number;
    query: InventoryQuery;
}>();
const emit = defineEmits<{
    action: [target: EditorTarget];
    query: [query: Partial<InventoryQuery>];
}>();
const headers = computed(() =>
    inventoryHeaders(
        props.resource,
        props.permissions,
        props.resource !== 'consumables' ||
            props.rows.some((row) => row.base != null && row.height != null),
        props.query.stockSummary,
    ),
);
const { sortBy, changesFromOptions } = useTableQuery(
    () => props.query,
    () => INVENTORY_SORT_COLUMNS,
);
const details = ref<InventoryRow | null>(null);
const canViewWeightDetails = computed(
    () =>
        props.resource === 'wastes' &&
        (props.permissions.canWrite || props.permissions.canAdjust || props.permissions.canAdd),
);

const hasWeightReferences = (row: InventoryRow) =>
    row.referenceRollTotalWeightKg != null ||
    row.sampleLengthM != null ||
    row.sampleNetWeightKg != null;

const cardValue = (row: InventoryRow, key: string) => {
    if (['base', 'height', 'currentStock', 'minStock'].includes(key))
        return numberText(row[key as 'base' | 'height' | 'currentStock' | 'minStock']);

    if (key === 'convertedQuantity') return quantityWithTwoDecimalsText(row.convertedQuantity);

    if (key === 'maxUnitCost') return currencyText(row.maxUnitCost);

    if (key === 'isActive') return row.isActive ? 'Activo' : 'Inactivo';

    if (['coneWeightKg', 'totalWeightKg', 'weightKg'].includes(key))
        return row.presentation.toUpperCase() === 'ROLLO'
            ? numberText(row[key as 'coneWeightKg' | 'totalWeightKg' | 'weightKg'])
            : '—';

    const value = row[key as keyof InventoryRow];
    return value == null || value === '' ? '—' : String(value);
};

const rowProps = ({ item }: { item: InventoryRow }) => ({
    class: Number(item.currentStock) < Number(item.minStock) ? 'low-stock' : '',
});
</script>

<template>
    <div
        class="inventory-table"
        :aria-busy="isLoading"
    >
        <ServerTable
            :headers="headers"
            :rows="rows"
            :total="total"
            :page="query.page"
            :page-size="query.length"
            :sort-by="sortBy"
            :row-props="rowProps"
            :is-loading="isLoading"
            :format-value="cardValue"
            must-sort
            @options="emit('query', changesFromOptions($event))"
        >
            <template #[`item.name`]="{ item }">
                <div class="item-identity">
                    <strong>{{ item.name }}</strong>
                    <span v-if="item.supplierName">{{ item.supplierName }}</span>
                </div>
                <VBtn
                    v-if="canViewWeightDetails && hasWeightReferences(item)"
                    size="x-small"
                    variant="text"
                    @click="details = item"
                >
                    Referencia del material de origen
                </VBtn>
            </template>
            <template
                v-for="key in ['base', 'height', 'minStock'] as const"
                #[`item.${key}`]="{ item }"
            >
                {{ numberText(item[key]) }}
            </template>
            <template #[`item.convertedQuantity`]="{ item }">
                {{ quantityWithTwoDecimalsText(item.convertedQuantity) }}
            </template>
            <template #[`item.currentStock`]="{ item }">
                <strong>{{ numberText(item.currentStock) }}</strong>
                <VChip
                    v-if="Number(item.currentStock) < Number(item.minStock)"
                    color="warning"
                    size="x-small"
                    class="ms-1"
                >
                    Stock bajo
                </VChip>
            </template>
            <template #[`item.maxUnitCost`]="{ item }">
                {{ currencyText(item.maxUnitCost) }}
            </template>
            <template #[`item.isActive`]="{ item }">
                <StateBadge :is-active="item.isActive" />
            </template>
            <template
                v-for="key in ['coneWeightKg', 'totalWeightKg', 'weightKg'] as const"
                #[`item.${key}`]="{ item }"
            >
                {{ item.presentation.toUpperCase() === 'ROLLO' ? numberText(item[key]) : '—' }}
            </template>
            <template #[`item.actions`]="{ item }">
                <InventoryRowActions
                    v-if="!query.stockSummary"
                    :row="item"
                    :permissions="permissions"
                    :is-waste="resource === 'wastes'"
                    @action="emit('action', $event)"
                />
            </template>
        </ServerTable>
        <VDialog
            v-if="canViewWeightDetails"
            :model-value="details !== null"
            max-width="480"
            @update:model-value="!$event && (details = null)"
        >
            <VCard
                v-if="details"
                role="dialog"
                aria-labelledby="weight-details-title"
            >
                <VCardTitle id="weight-details-title">
                    Referencia del material de origen: {{ details.name }}
                </VCardTitle>
                <VCardText>
                    <dl>
                        <template v-if="details.referenceRollTotalWeightKg != null">
                            <dt>Peso del rollo completo de origen con cono (kg)</dt>
                            <dd>{{ numberText(details.referenceRollTotalWeightKg) }}</dd>
                        </template>
                        <template
                            v-if="
                                details.sampleLengthM != null || details.sampleNetWeightKg != null
                            "
                        >
                            <dt>Referencia histórica del material de origen</dt>
                            <dd>
                                Largo: {{ numberText(details.sampleLengthM) }} m · Peso neto:
                                {{ numberText(details.sampleNetWeightKg) }} kg
                            </dd>
                        </template>
                    </dl>
                </VCardText>
                <VCardActions><VBtn @click="details = null">Cerrar detalles</VBtn></VCardActions>
            </VCard>
        </VDialog>
    </div>
</template>

<style scoped>
.inventory-table {
    min-width: 0;
}
.inventory-table :deep(.low-stock) {
    --table-row-highlight: rgb(var(--v-theme-table-stock-warning));
}
.item-identity {
    text-align: left;
    min-width: 160px;
    padding: 0.35rem 0;
}
.item-identity span {
    display: block;
    color: rgb(var(--v-theme-muted));
    font-size: 0.75rem;
}
dt {
    color: rgb(var(--v-theme-muted));
    margin-top: 0.7rem;
    font-size: 0.8rem;
}
dd {
    font-weight: 600;
}
</style>
