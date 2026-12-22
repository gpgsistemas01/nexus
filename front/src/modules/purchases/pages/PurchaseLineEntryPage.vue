<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue';
import { usePurchaseLineEntry } from '../composables/usePurchaseLineEntry.js';
import { PURCHASE_CONFIG } from '../purchaseConfig.js';
import { getLookupPresentation } from '../../../shared/utils/articleOptions.js';
import BarcodeLookup from '../../../shared/components/BarcodeLookup.vue';
import { useBarcodeLookup } from '../../../shared/composables/useBarcodeLookup.js';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { materialCatalogService } from '../../../shared/services/materialCatalogService.js';
import type { PurchaseResource, PurchaseDetail } from '../purchase.js';
import type { ItemCreation } from '../../../shared/lookup.js';
import type { LookupItem } from '../../../shared/lookup.js';
import PurchaseLineEntryForm from '../components/PurchaseLineEntryForm.vue';

const props = defineProps<{
    columns: string[];
    resource: PurchaseResource;
    supplier: LookupItem;
    isDisabled: boolean;
    canRead: boolean;
    canCreate: boolean;
}>();
const emit = defineEmits<{ add: [line: PurchaseDetail]; create: [request: ItemCreation] }>();
const form = useTemplateRef<InstanceType<typeof PurchaseLineEntryForm>>('form');
const scanner = useTemplateRef<InstanceType<typeof BarcodeLookup>>('scanner');
const line = usePurchaseLineEntry({
    resource: props.resource,
    canRead: props.canRead,
    isDisabled: () => props.isDisabled,
    onAdded: (value) => {
        emit('add', value);
        void nextTick(() => {
            if (!scanner.value?.focus()) form.value?.focusArticle();
        });
    },
});
const { values, errors, items, item } = line;

const { onDenied } = usePageAccess();
const scan = useBarcodeLookup({
    request: (barcode, signal) =>
        materialCatalogService.list(
            props.resource,
            { search: '', page: 1, barcode, supplierId: props.supplier.id },
            signal,
        ),
    onDenied,
    onFound: (scanned) => {
        if (!props.canRead || props.isDisabled) return;

        line.selectScannedItem(scanned);
        scanner.value?.clear();
        void nextTick(() => form.value?.focusQuantity());
    },
});
watch(() => props.supplier.id, scan.clear, { flush: 'sync' });
</script>

<template>
    <PurchaseLineEntryForm
        ref="form"
        :columns="columns"
        :item-label="PURCHASE_CONFIG[resource].item"
        :values="values"
        :errors="errors"
        :items="items.state.value"
        :selected="item"
        :presentation="getLookupPresentation(item)"
        :cost-is-total="line.costIsTotal.value"
        :cost-total-by-area="line.costTotalByArea.value"
        :can-cost-by-area="line.canCostByArea.value"
        :automatic-total-cost="line.automaticTotalCost.value"
        :is-disabled="isDisabled"
        :can-read="canRead"
        :can-create="canCreate"
        @update:cost-is-total="line.costIsTotal.value = $event"
        @update:cost-total-by-area="line.costTotalByArea.value = $event"
        @update="line.update"
        @blur="line.blur"
        @search="items.updateSearch"
        @more="items.loadMore"
        @retry="items.retry"
        @add="line.add"
        @create="emit('create', { supplier, search: $event, onCreated: line.selectCreatedItem })"
    >
        <template #barcode>
            <BarcodeLookup
                v-if="canRead && !isDisabled"
                :key="supplier.id"
                ref="scanner"
                :is-reading="scan.isReading.value"
                :error="scan.error.value"
                @submit="scan.submit"
                @reset="scan.clear"
            />
        </template>
    </PurchaseLineEntryForm>
</template>
