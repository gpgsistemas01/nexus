<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, useTemplateRef, watch } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { PERMISSIONS } from '@nexus/permissions';
import { usePurchaseLineEntry } from '../composables/usePurchaseLineEntry.js';
import { PURCHASE_CONFIG } from '../purchaseConfig.js';
import { getLookupPresentation } from '../../../shared/utils/articleOptions.js';
import BarcodeLookup from '../../../shared/components/BarcodeLookup.vue';
import { draftOption } from '../../../shared/composables/useDocumentDraft.js';
import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';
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
    draft?: DocumentDraft;
    resource: PurchaseResource;
    supplier: LookupItem;
    isDisabled: boolean;
    canRead: boolean;
    canCreate: boolean;
}>();
const emit = defineEmits<{ add: [line: PurchaseDetail]; create: [request: ItemCreation] }>();
const BarcodeDirectoryDialog = defineAsyncComponent(
    () => import('../../catalogs/pages/BarcodeDirectoryDialog.vue'),
);
const form = useTemplateRef<InstanceType<typeof PurchaseLineEntryForm>>('form');
const scanner = useTemplateRef<InstanceType<typeof BarcodeLookup>>('scanner');
const line = usePurchaseLineEntry({
    resource: props.resource,
    initialDraft: props.draft?.line.value,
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
const editingSku = ref(false);
const canEditSku = computed(
    () =>
        props.canRead &&
        !props.isDisabled &&
        !!item.value &&
        props.columns.includes('sku') &&
        has(PERMISSIONS.MATERIAL_CATALOGS_MANAGE),
);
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
    request: (barcode, page, barcodePrefix, signal, search = '') =>
        materialCatalogService.list(
            props.resource,
            { search, page, barcode, barcodePrefix, supplierId: props.supplier.id },
            signal,
        ),
    onDenied,
    onFound: (scanned) => {
        if (!props.canRead || props.isDisabled) return;

        line.selectScannedItem(scanned);
        props.draft?.markChanged();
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

props.draft?.trackLine(() => ({
    values: { ...line.values },
    selected: draftOption(line.item.value, true),
    costIsTotal: line.manualCostIsTotal.value,
    costTotalByArea: line.costTotalByArea.value,
}));

const add = async () => {
    await line.add();
    await nextTick();
    form.value?.focusError();
};

const update = (...args: Parameters<typeof line.update>) => {
    if (args[0] === 'materialId') scan.fromName();

    line.update(...args);
    props.draft?.markChanged();
    if (args[0] === 'materialId' && args[1]) void nextTick(() => form.value?.focusQuantity());
};

const requestArticle = (search: string) => {
    emit('create', {
        supplier: props.supplier,
        search,
        onCreated: (created) => {
            if (!created.isDisabled) scan.fromName();

            line.selectCreatedItem(created);
            if (!created.isDisabled) props.draft?.markChanged();

            if (!created.isDisabled && values.materialId === created.id)
                void nextTick(() => form.value?.focusQuantity());
        },
    });
};

const applyEditedSku = (id: string, sku: string) => {
    if (item.value?.id === id) {
        scan.choose(item.value, sku);
        void items.refresh('');
    }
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
        @update:cost-is-total="
            line.costIsTotal.value = $event;
            draft?.markChanged();
        "
        @update:cost-total-by-area="
            line.costTotalByArea.value = $event;
            draft?.markChanged();
        "
        @update="update"
        @blur="line.blur"
        @search="items.updateSearch"
        @more="items.loadMore"
        @retry="items.retry"
        @add="add"
        @create="requestArticle"
    >
        <template #sku>
            <BarcodeLookup
                :key="supplier.id"
                ref="scanner"
                :option="scan.option.value"
                :state="scan.state.value"
                :error="scan.error.value"
                :is-disabled="!canRead || isDisabled"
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
            <VBtn
                v-if="canEditSku"
                type="button"
                size="small"
                variant="text"
                @click="editingSku = true"
            >
                Editar SKU
            </VBtn>
        </template>
    </PurchaseLineEntryForm>
    <BarcodeDirectoryDialog
        v-if="editingSku && canEditSku && item"
        :article="{ id: item.id, name: item.title }"
        :initial-type="resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE'"
        initial-search=""
        article-only
        @sku-saved="applyEditedSku"
        @close="editingSku = false"
    />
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
