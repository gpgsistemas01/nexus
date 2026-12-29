<script setup lang="ts">
import { PURCHASE_DETAIL_LABELS } from '../purchaseConfig.js';
import { GOODS_RECEIPT_DETAIL_STATUSES } from '@nexus/purchase-statuses';
import { computed, ref, useSlots } from 'vue';
import { VDataTable } from 'vuetify/components/VDataTable';
import type { DataTableHeader, DataTableSortItem } from 'vuetify';
import TableFrame from '../../../shared/components/TableFrame.vue';
import TableAction from '../../../shared/components/TableAction.vue';
import ResponsiveTableCards from '../../../shared/components/ResponsiveTableCards.vue';
import {
    currencyText,
    numberText,
    convertedQuantityText,
} from '../../../shared/utils/formatNumbers.js';
import type { PurchaseDetail } from '../purchase.js';

const props = defineProps<{
    rows: PurchaseDetail[];
    itemLabel: string;
    showSku: boolean;
    canChange: boolean;
    canRemove: boolean;
    isDisabled: boolean;
}>();
const emit = defineEmits<{
    remove: [id: string];
    correct: [row: PurchaseDetail];
    cancel: [row: PurchaseDetail];
}>();
const slots = useSlots();
const numeric = ['base', 'height', 'quantity'] as const;
const money = ['costPerUnitType', 'netPurchaseAmount', 'grossPurchaseAmount'] as const;
const headers = computed<DataTableHeader<PurchaseDetail>[]>(() => [
    ...(slots.entry && props.showSku
        ? [{ title: 'SKU / Código', key: 'sku', align: 'start' as const }]
        : []),
    { title: props.itemLabel, key: 'name', align: 'start' as const, nowrap: true, fixed: 'start' },
    {
        title: 'Medidas',
        children: [
            { title: 'Base', key: 'base', align: 'end' as const },
            { title: 'Altura', key: 'height', align: 'end' as const },
        ],
    },
    { title: 'Presentación', key: 'presentation', align: 'start' as const },
    { title: 'Compra', key: 'quantity', align: 'end' as const },
    {
        title: PURCHASE_DETAIL_LABELS.costPerPresentation,
        key: 'costPerUnitType',
        align: 'end' as const,
    },
    {
        title: 'Alcance del costo',
        key: 'costScope',
        sortable: false,
        value: (item) => (item.costIsTotal ? 'Total del detalle' : 'Por presentación'),
    },
    {
        title: 'Conversión',
        children: [
            { title: 'Cantidad', key: 'convertedQuantity', align: 'end' as const },
            { title: 'Unidad', key: 'unitMeasure', align: 'start' as const },
        ],
    },
    {
        title: 'Importes',
        children: [
            { title: 'Monto s/ IVA', key: 'netPurchaseAmount', align: 'end' as const },
            { title: 'Monto c/ IVA', key: 'grossPurchaseAmount', align: 'end' as const },
        ],
    },
    ...(props.canChange || props.canRemove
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
]);
const sortBy = ref<DataTableSortItem[]>([]);

const cardValue = (item: PurchaseDetail, key: string) => {
    if (['base', 'height', 'quantity'].includes(key))
        return numberText(item[key as 'base' | 'height' | 'quantity']);

    if (key === 'convertedQuantity')
        return convertedQuantityText(item.convertedQuantity, item.unitMeasure);

    const moneyKey = money.find((column) => column === key);
    if (moneyKey) return currencyText(item[moneyKey], moneyKey === 'costPerUnitType' ? 6 : 2);

    if (key === 'costScope') {
        if (item.costTotalByArea) return `Total · ${currencyText(item.conversionUnitCost)} por m²`;

        return item.costIsTotal ? 'Total del detalle' : 'Por presentación';
    }

    if (key === 'name')
        return item.status === GOODS_RECEIPT_DETAIL_STATUSES.CANCELED
            ? `${item.name} Cancelado`
            : item.name;

    const value = item[key as keyof PurchaseDetail];
    return value == null || value === '' ? '—' : String(value);
};
</script>

<template>
    <TableFrame
        fit-columns
        mobile-cards
        details
        :class="{
            'table-frame--entry': !!$slots.entry,
            'table-frame--sku': !!$slots.entry && showSku,
        }"
    >
        <VDataTable
            v-model:sort-by="sortBy"
            :headers="headers"
            :items="rows"
            :hide-no-data="!!$slots.entry"
            item-value="id"
            :items-per-page="10"
            :items-per-page-options="[10, 20, 50]"
            :mobile="false"
            density="compact"
            no-data-text="Agrega un detalle a la compra."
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
                {{ numberText(item[key]) }}
            </template>
            <template #[`item.convertedQuantity`]="{ item }">
                {{ convertedQuantityText(item.convertedQuantity, item.unitMeasure) }}
            </template>
            <template
                v-for="key in money"
                :key="key"
                #[`item.${key}`]="{ item }"
            >
                {{ currencyText(item[key], key === 'costPerUnitType' ? 6 : 2) }}
            </template>
            <template #[`item.sku`]="{ item }">
                {{ item.sku || '—' }}
            </template>
            <template #[`item.name`]="{ item }">
                {{ item.name }}
                <small
                    v-if="item.status === GOODS_RECEIPT_DETAIL_STATUSES.CANCELED"
                    class="d-block text-error"
                >
                    Cancelado
                </small>
            </template>
            <template #[`item.actions`]="{ item }">
                <TableAction
                    v-if="
                        item.status === GOODS_RECEIPT_DETAIL_STATUSES.ACTIVE &&
                        item.isNew &&
                        canRemove
                    "
                    label="Quitar detalle nuevo"
                    icon="$delete"
                    color="error"
                    :is-disabled="isDisabled"
                    @click="emit('remove', item.id)"
                />
                <template
                    v-if="
                        canChange &&
                        !item.isNew &&
                        item.status === GOODS_RECEIPT_DETAIL_STATUSES.ACTIVE
                    "
                >
                    <TableAction
                        label="Corregir detalle"
                        icon="$edit"
                        :is-disabled="isDisabled"
                        @click="emit('correct', item)"
                    />
                    <TableAction
                        label="Cancelar detalle"
                        icon="$delete"
                        color="error"
                        :is-disabled="isDisabled"
                        @click="emit('cancel', item)"
                    />
                </template>
            </template>
        </VDataTable>
        <ResponsiveTableCards
            title-key="name"
            :headers="headers"
            :rows="rows"
            :format-value="cardValue"
            :sort-by="sortBy"
            sort-rows
            @sort-by="sortBy = $event"
        >
            <template #[`item.name`]="{ item }">
                {{ cardValue(item, 'name') }}
            </template>
            <template #[`item.actions`]="{ item }">
                <TableAction
                    v-if="
                        item.status === GOODS_RECEIPT_DETAIL_STATUSES.ACTIVE &&
                        item.isNew &&
                        canRemove
                    "
                    label="Quitar detalle nuevo"
                    icon="$delete"
                    color="error"
                    :is-disabled="isDisabled"
                    @click="emit('remove', item.id)"
                />
                <template
                    v-if="
                        canChange &&
                        !item.isNew &&
                        item.status === GOODS_RECEIPT_DETAIL_STATUSES.ACTIVE
                    "
                >
                    <TableAction
                        label="Corregir detalle"
                        icon="$edit"
                        :is-disabled="isDisabled"
                        @click="emit('correct', item)"
                    />
                    <TableAction
                        label="Cancelar detalle"
                        icon="$delete"
                        color="error"
                        :is-disabled="isDisabled"
                        @click="emit('cancel', item)"
                    />
                </template>
            </template>
        </ResponsiveTableCards>
    </TableFrame>
</template>
