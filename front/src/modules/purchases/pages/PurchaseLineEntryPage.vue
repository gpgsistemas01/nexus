<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { PERMISSIONS } from '@nexus/permissions';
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
import SupplierBarcodeDialog from './SupplierBarcodeDialog.vue';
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
        const { selectedCode, usedCode } = scan;
        const focusCode = usedCode.value;
        emit('add', { ...value, sku: selectedCode.value });
        scan.fromName();
        void nextTick(() => {
            if (focusCode) scanner.value?.focus();
            else form.value?.focusArticle();
        });
    },
});
const { values, errors, items, item } = line;

const { has, onDenied } = usePageAccess();
const codeToLink = ref('');
const canLinkCode = computed(
    () =>
        props.canRead &&
        !props.isDisabled &&
        props.columns.includes('sku') &&
        has(PERMISSIONS.MATERIAL_CATALOGS_MANAGE) &&
        has(PERMISSIONS.GOODS_RECEIPTS_MANAGE),
);
const scan = useBarcodeLookup({
    enabled: () =>
        props.columns.includes('sku') && props.canRead && !props.isDisabled && !!props.supplier.id,
    supplier: () => props.supplier.id,
    selected: () => item.value,
    request: (barcode, page, barcodePrefix, signal) =>
        materialCatalogService.list(
            props.resource,
            { search: '', page, barcode, barcodePrefix, supplierId: props.supplier.id },
            signal,
        ),
    onDenied,
    onFound: (scanned) => {
        if (!props.canRead || props.isDisabled) return;

        line.selectScannedItem(scanned);
        void nextTick(() => form.value?.focusQuantity());
    },
});
watch(
    () => props.supplier.id,
    () => {
        scan.fromName();
        codeToLink.value = '';
    },
    { flush: 'sync' },
);

const update = (...args: Parameters<typeof line.update>) => {
    if (args[0] === 'materialId') scan.fromName();

    line.update(...args);
};

const linkableCode = computed(() =>
    canLinkCode.value && !/^NX-(ART|INV)-/i.test(scan.unknownCode.value)
        ? scan.unknownCode.value
        : '',
);

const linkCode = (selected: LookupItem) => {
    scan.choose(selected, codeToLink.value);
    codeToLink.value = '';
};

const closeCodeDialog = () => {
    codeToLink.value = '';
    void nextTick(() => scanner.value?.focus());
};
</script>

<template>
    <PurchaseLineEntryForm
        ref="form"
        :columns="columns"
        :is-reading-code="scan.isReading.value"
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
        @update="update"
        @blur="line.blur"
        @search="items.updateSearch"
        @more="items.loadMore"
        @retry="items.retry"
        @add="line.add"
        @create="emit('create', { supplier, search: $event, onCreated: line.selectCreatedItem })"
    >
        <template #sku>
            <BarcodeLookup
                :key="supplier.id"
                ref="scanner"
                :option="scan.option.value"
                :state="scan.state.value"
                :error="scan.error.value"
                :is-disabled="!canRead || isDisabled"
                hint="Usa el SKU interno NX-ART del libro."
                @select="scan.select($event, () => update('materialId', ''))"
                @resolve="scan.submit"
                @search="scan.search"
                @more="scan.more"
                @retry="scan.retry"
            />
            <p
                v-if="scan.unknownCode.value"
                class="text-caption mt-1"
                role="status"
            >
                Código sin coincidencia. Usa el SKU interno o busca por nombre.
            </p>
            <VBtn
                v-if="linkableCode"
                type="button"
                size="small"
                variant="text"
                @keydown.enter.stop
                @click="codeToLink = linkableCode"
            >
                Vincular código
            </VBtn>
        </template>
    </PurchaseLineEntryForm>
    <SupplierBarcodeDialog
        v-if="codeToLink && canLinkCode"
        :code="codeToLink"
        :supplier="supplier"
        :resource="resource"
        @registered="linkCode"
        @close="closeCodeDialog"
        @denied="onDenied"
    />
</template>
