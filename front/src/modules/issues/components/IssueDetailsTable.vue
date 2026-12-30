<script setup lang="ts">
import { computed, ref, useSlots } from 'vue';
import { VDataTable } from 'vuetify/components/VDataTable';
import { mdiUndoVariant } from '@mdi/js';
import {
    convertedQuantityDifference,
    recordedConvertedQuantityDifference,
} from '@nexus/stock-quantity';
import type { DataTableHeader, DataTableSortItem } from 'vuetify';
import TableFrame from '../../../shared/components/TableFrame.vue';
import TableAction from '../../../shared/components/TableAction.vue';
import ResponsiveTableCards from '../../../shared/components/ResponsiveTableCards.vue';
import RecordTotals from '../../../shared/components/RecordTotals.vue';
import { MAX_UNIT_COST_LABEL } from '../../../shared/ui/inventoryLabels.js';
import IssueSupplyField from './IssueSupplyField.vue';
import {
    numberText,
    currencyText,
    convertedQuantityText,
} from '../../../shared/utils/formatNumbers.js';
import {
    canReturnIssueDetail,
    getIssueReturnableQuantity,
    canRemoveIssueDetail,
    getIssuePendingQuantity,
    getIssueQuantityUnit,
    getIssueDetailDeliveryState,
} from '../issueRules.js';
import { getIssueDetailAmounts, getIssueTotals } from '../issueDetails.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import type { IssueDetail, IssueMode, IssueResource, IssueSupplyChanges } from '../issue.js';

const props = defineProps<{
    rows: IssueDetail[];
    showSku: boolean;
    mode: IssueMode;
    resource: IssueResource;
    isDisabled: boolean;
    canReadCosts: boolean;
    isHistorical: boolean;
    canReturnDetails: boolean;
    captureInitialProject: boolean;
}>();
const emit = defineEmits<{
    remove: [id: string];
    supply: [id: string, changes: IssueSupplyChanges];
    return: [row: IssueDetail];
}>();
const slots = useSlots();

const groupWasteColumns = (title: string, columns: DataTableHeader<IssueDetail>[]) =>
    props.resource === 'wastes' && columns.length > 1
        ? [{ title, align: 'center' as const, children: columns }]
        : columns;

const detailAmounts = (item: IssueDetail) => getIssueDetailAmounts(item, props.isHistorical);

const amountText = (value: number | null) =>
    props.isHistorical && value == null ? 'Sin verificar' : currencyText(value);

const amountColumns = [
    {
        title: 'Monto solicitado',
        key: 'requested',
        align: 'end',
        value: (item) => detailAmounts(item).requested,
    },
    {
        title: 'Monto entregado neto',
        key: 'delivered',
        align: 'end',
        value: (item) => detailAmounts(item).delivered,
    },
] satisfies DataTableHeader<IssueDetail>[];

const totals = computed(() => {
    if (!props.canReadCosts) return [];

    const { requested, delivered } = getIssueTotals(props.rows, props.isHistorical);
    return [
        { label: 'Total solicitado', value: amountText(requested) },
        { label: 'Total entregado neto', value: amountText(delivered) },
    ];
});

const headers = computed<DataTableHeader<IssueDetail>[]>(() => {
    const { mode, resource, canReadCosts, canReturnDetails } = props;
    const showDeliveryInEdit =
        mode === 'edit' && props.rows.some((row) => row.suppliedQuantity > 0);
    const showRecordedProject =
        (mode === 'view' || mode === 'header' || showDeliveryInEdit) &&
        props.rows.some((row) => row.suppliedQuantity > 0);

    return [
        ...(slots.entry && props.showSku && resource !== 'wastes'
            ? [{ title: 'SKU / Código', key: 'sku', align: 'start' as const }]
            : []),
        {
            title: ISSUE_CONFIG[resource].item,
            key: 'name',
            align: 'start',
            nowrap: true,
            fixed: 'start',
        },
        {
            title: 'Medidas',
            children: [
                { title: 'Base', key: 'base', align: 'end' },
                { title: 'Altura', key: 'height', align: 'end' },
            ],
        },
        { title: 'Presentación', key: 'presentation', align: 'start' },
        { title: 'Salida', key: 'quantity', align: 'end' },
        {
            title: 'Conversión',
            children: [
                { title: 'Cantidad', key: 'convertedQuantity', align: 'end' },
                { title: 'Unidad', key: 'unitMeasure', align: 'start' },
            ],
        },
        ...(canReadCosts
            ? [
                  { title: MAX_UNIT_COST_LABEL, key: 'maxUnitCost', align: 'end' as const },
                  { title: 'Importes', children: [...amountColumns] },
              ]
            : []),
        ...groupWasteColumns('Surtido registrado', [
            ...(showDeliveryInEdit || ['supply', 'return', 'view', 'header'].includes(mode)
                ? [{ title: 'Cantidad surtida', key: 'suppliedQuantity', align: 'end' as const }]
                : []),
            ...(showDeliveryInEdit || ['supply', 'view', 'header'].includes(mode)
                ? [{ title: 'Pendiente de surtir', key: 'pendingQuantity', align: 'end' as const }]
                : []),
        ]),
        ...(['return', 'view', 'header'].includes(mode)
            ? groupWasteColumns('Devolución', [
                  { title: 'Cantidad devuelta', key: 'returnedQuantity', align: 'end' },
                  { title: 'Saldo entregado', key: 'deliveredQuantity', align: 'end' },
              ])
            : []),
        ...(mode === 'view' || mode === 'header'
            ? [{ title: 'Estado del detalle', key: 'fulfillmentStatus', align: 'start' as const }]
            : []),
        ...(showRecordedProject
            ? [
                  {
                      title: 'Cantidad de proyecto',
                      key: 'recordedProjectQuantity',
                      align: 'end' as const,
                  },
                  {
                      title: 'Diferencia',
                      key: 'convertedQuantityDifference',
                      align: 'end' as const,
                  },
              ]
            : []),
        ...(props.captureInitialProject
            ? [
                  {
                      title: 'Cantidad de proyecto',
                      key: 'projectConvertedQuantity',
                      align: 'end' as const,
                      sortable: false,
                  },
              ]
            : []),
        ...(mode === 'supply'
            ? [
                  ...groupWasteColumns('Captura de surtido', [
                      {
                          title: 'Cantidad a surtir',
                          key: 'quantityToSupply',
                          align: 'end',
                      },
                      {
                          title: 'Cantidad de proyecto',
                          key: 'projectConvertedQuantity',
                          align: 'end',
                      },
                      { title: 'Diferencia', key: 'difference', align: 'end' },
                  ]),
                  {
                      title: 'Surtir',
                      key: 'supply',
                      align: 'center' as const,
                      fixed: 'end' as const,
                      sortable: false,
                  },
              ]
            : []),
        ...(canReturnDetails || ['create', 'edit', 'append'].includes(mode)
            ? [
                  {
                      title: 'Acciones',
                      key: 'actions',
                      align: 'center' as const,
                      fixed: 'end' as const,
                      sortable: false,
                  },
              ]
            : []),
    ];
});
const numeric = ['base', 'height', 'quantity', 'suppliedQuantity', 'returnedQuantity'] as const;
const sortBy = ref<DataTableSortItem[]>([]);

const deliveryState = (item: IssueDetail) => getIssueDetailDeliveryState(item);

const deliveryClass = (item: IssueDetail) => {
    const state = deliveryState(item);
    if (!state) return '';

    return state === 'Surtido' ? 'issue-detail--supplied' : 'issue-detail--partial';
};

const quantityText = (item: IssueDetail, value: number | null) => {
    const formatted = numberText(value);
    if (value == null || (props.resource === 'wastes' && item.rollGroup == null)) return formatted;

    const unit = getIssueQuantityUnit(item, value);
    return unit ? `${formatted} ${unit}` : formatted;
};

const projectValue = (item: IssueDetail) =>
    item.isOriginallySupplied && item.projectConvertedQuantity !== ''
        ? convertedQuantityText(item.projectConvertedQuantity, item.unitMeasure, {
              useGrouping: false,
          })
        : item.projectConvertedQuantity;

const recordedProjectText = (item: IssueDetail, value: number | string | undefined) => {
    if (item.suppliedQuantity <= 0) return '—';

    return value == null || value === ''
        ? 'Sin verificar'
        : convertedQuantityText(value, item.unitMeasure);
};

const projectDifference = (item: IssueDetail) =>
    item.projectConvertedQuantity === ''
        ? null
        : convertedQuantityDifference(item.convertedQuantity, item.projectConvertedQuantity);

const recordedDifference = (item: IssueDetail) =>
    recordedConvertedQuantityDifference(
        item.convertedQuantity,
        item.projectConvertedQuantity,
        item.convertedQuantityDifference,
    );

const cardValue = (item: IssueDetail, key: string) => {
    if (key === 'base' || key === 'height') return numberText(item[key]);

    if (key === 'quantity' || key === 'suppliedQuantity' || key === 'returnedQuantity')
        return quantityText(item, item[key]);

    if (key === 'name') return [item.name, item.supplierName ?? ''].filter(Boolean).join('\n');

    if (key === 'convertedQuantity')
        return convertedQuantityText(item.convertedQuantity, item.unitMeasure);

    if (key === 'maxUnitCost') return currencyText(item.maxUnitCost);

    if (key === 'requested' || key === 'delivered') return amountText(detailAmounts(item)[key]);

    if (key === 'pendingQuantity') return quantityText(item, getIssuePendingQuantity(item));

    if (key === 'deliveredQuantity') return numberText(getIssueReturnableQuantity(item));

    if (key === 'difference')
        return convertedQuantityText(projectDifference(item), item.unitMeasure);

    if (key === 'projectConvertedQuantity') return projectValue(item);

    if (key === 'recordedProjectQuantity')
        return recordedProjectText(item, item.projectConvertedQuantity);

    if (key === 'convertedQuantityDifference')
        return recordedProjectText(item, recordedDifference(item) ?? undefined);

    if (key === 'isSupplied') return item.isSupplied ? 'Sí' : 'No';

    const value = item[key as keyof IssueDetail];
    return value == null || value === '' ? '—' : String(value);
};

const sortValue = (item: IssueDetail, key: string): unknown => {
    if (key === 'requested' || key === 'delivered') return detailAmounts(item)[key];

    if (key === 'pendingQuantity') return getIssuePendingQuantity(item);

    if (key === 'deliveredQuantity') return getIssueReturnableQuantity(item);

    if (key === 'recordedProjectQuantity')
        return item.projectConvertedQuantity === '' ? null : Number(item.projectConvertedQuantity);

    if (key === 'difference') return projectDifference(item);

    if (key === 'convertedQuantityDifference') return recordedDifference(item);

    return item[key as keyof IssueDetail];
};
</script>

<template>
    <TableFrame
        fit-columns
        mobile-cards
        details
        :class="{
            'table-frame--entry': !!$slots.entry,
            'table-frame--sku': !!$slots.entry && showSku && resource !== 'wastes',
        }"
    >
        <VDataTable
            v-model:sort-by="sortBy"
            :headers="headers"
            :items="rows"
            :row-props="({ item }) => ({ class: deliveryClass(item) })"
            :hide-no-data="!!$slots.entry"
            item-value="id"
            :items-per-page="10"
            :items-per-page-options="[10, 20, 50]"
            :mobile="false"
            density="compact"
            no-data-text="Agrega un detalle a la salida."
            items-per-page-text="Detalles por página:"
            page-text="{0}–{1} de {2}"
        >
            <template #[`body.append`]="{ columns }">
                <slot
                    name="entry"
                    :columns="columns.map((column) => String(column.key))"
                />
            </template>
            <template
                v-for="key in numeric"
                :key="key"
                #[`item.${key}`]="{ item }"
            >
                {{
                    key === 'base' || key === 'height'
                        ? numberText(item[key])
                        : quantityText(item, item[key])
                }}
            </template>
            <template #[`item.sku`]="{ item }">
                {{ item.sku || '—' }}
            </template>
            <template #[`item.name`]="{ item }">
                <span>{{ item.name }}</span>
                <small
                    v-if="item.supplierName"
                    class="detail-supplier"
                >
                    {{ item.supplierName }}
                </small>
                <small
                    v-if="mode !== 'view' && mode !== 'header' && deliveryState(item)"
                    class="detail-delivery"
                >
                    {{ deliveryState(item) }}
                </small>
            </template>
            <template #[`item.convertedQuantity`]="{ item }">
                {{ convertedQuantityText(item.convertedQuantity, item.unitMeasure) }}
            </template>
            <template #[`item.fulfillmentStatus`]="{ item }">
                {{ item.fulfillmentStatus || '—' }}
            </template>
            <template #[`item.pendingQuantity`]="{ item }">
                {{ quantityText(item, getIssuePendingQuantity(item)) }}
            </template>
            <template #[`item.deliveredQuantity`]="{ item }">
                {{ numberText(getIssueReturnableQuantity(item)) }}
            </template>
            <template #[`item.maxUnitCost`]="{ item }">
                {{ currencyText(item.maxUnitCost) }}
            </template>
            <template
                v-for="{ key } in amountColumns"
                :key="key"
                #[`item.${key}`]="{ value }"
            >
                {{ amountText(value) }}
            </template>
            <template #[`item.quantityToSupply`]="{ item }">
                <IssueSupplyField
                    field="quantityToSupply"
                    :item="item"
                    :is-disabled="isDisabled"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.projectConvertedQuantity`]="{ item }">
                <IssueSupplyField
                    field="projectConvertedQuantity"
                    :item="item"
                    :is-disabled="isDisabled"
                    :is-initial="captureInitialProject"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.recordedProjectQuantity`]="{ item }">
                {{ cardValue(item, 'recordedProjectQuantity') }}
            </template>
            <template #[`item.convertedQuantityDifference`]="{ item }">
                {{ cardValue(item, 'convertedQuantityDifference') }}
            </template>
            <template #[`item.difference`]="{ item }">
                {{ cardValue(item, 'difference') }}
            </template>
            <template #[`item.supply`]="{ item }">
                <IssueSupplyField
                    field="supply"
                    :item="item"
                    :is-disabled="isDisabled"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.actions`]="{ item }">
                <TableAction
                    v-if="canReturnDetails && canReturnIssueDetail(item)"
                    label="Devolver detalle de salida"
                    :icon="`svg:${mdiUndoVariant}`"
                    color="accent"
                    :is-disabled="isDisabled"
                    @click="emit('return', item)"
                />
                <TableAction
                    v-else-if="
                        ['create', 'edit', 'append'].includes(mode) && canRemoveIssueDetail(item)
                    "
                    label="Eliminar detalle"
                    icon="$delete"
                    color="error"
                    :is-disabled="isDisabled"
                    @click="emit('remove', item.id)"
                />
            </template>
        </VDataTable>
        <ResponsiveTableCards
            title-key="name"
            :headers="headers"
            :rows="rows"
            :row-class="deliveryClass"
            :format-value="cardValue"
            :sort-by="sortBy"
            sort-rows
            :sort-value="sortValue"
            @sort-by="sortBy = $event"
        >
            <template #[`item.name`]="{ item }">
                <span>{{ item.name }}</span>
                <small
                    v-if="item.supplierName"
                    class="detail-supplier"
                >
                    {{ item.supplierName }}
                </small>
                <small
                    v-if="mode !== 'view' && mode !== 'header' && deliveryState(item)"
                    class="detail-delivery"
                >
                    {{ deliveryState(item) }}
                </small>
            </template>
            <template #[`item.fulfillmentStatus`]="{ item }">
                {{ item.fulfillmentStatus || '—' }}
            </template>
            <template #[`item.quantityToSupply`]="{ item }">
                <IssueSupplyField
                    field="quantityToSupply"
                    :item="item"
                    :is-disabled="isDisabled"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.projectConvertedQuantity`]="{ item }">
                <IssueSupplyField
                    field="projectConvertedQuantity"
                    :item="item"
                    :is-disabled="isDisabled"
                    :is-initial="captureInitialProject"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.supply`]="{ item }">
                <IssueSupplyField
                    field="supply"
                    :item="item"
                    :is-disabled="isDisabled"
                    @supply="emit('supply', item.id, $event)"
                />
            </template>
            <template #[`item.actions`]="{ item }">
                <TableAction
                    v-if="canReturnDetails && canReturnIssueDetail(item)"
                    label="Devolver detalle de salida"
                    :icon="`svg:${mdiUndoVariant}`"
                    color="accent"
                    :is-disabled="isDisabled"
                    @click="emit('return', item)"
                />
                <TableAction
                    v-else-if="
                        ['create', 'edit', 'append'].includes(mode) && canRemoveIssueDetail(item)
                    "
                    label="Eliminar detalle"
                    icon="$delete"
                    color="error"
                    :is-disabled="isDisabled"
                    @click="emit('remove', item.id)"
                />
            </template>
        </ResponsiveTableCards>
    </TableFrame>
    <RecordTotals
        v-if="canReadCosts"
        class="issue-totals"
        label="Totales de salida"
        :fields="totals"
    />
</template>

<style scoped>
.detail-supplier {
    display: block;
    color: rgb(var(--v-theme-muted));
    font-size: 0.8rem;
}
.issue-totals {
    margin-block-start: 1rem;
}
.detail-delivery {
    display: block;
    font-weight: 600;
}
:deep(.issue-detail--supplied),
:deep(.issue-detail--supplied > td) {
    background-color: color-mix(
        in srgb,
        rgb(var(--v-theme-success)) 18%,
        rgb(var(--v-theme-surface))
    );
}
:deep(.issue-detail--supplied) {
    box-shadow: inset 4px 0 rgb(var(--v-theme-success));
}
:deep(.issue-detail--partial),
:deep(.issue-detail--partial > td) {
    background-color: color-mix(in srgb, rgb(var(--v-theme-info)) 10%, rgb(var(--v-theme-surface)));
}
</style>
