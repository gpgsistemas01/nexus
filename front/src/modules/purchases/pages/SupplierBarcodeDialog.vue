<script setup lang="ts">
import { computed, ref } from 'vue';
import { VTextField } from 'vuetify/components/VTextField';
import EditorDialog from '../../../shared/components/EditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { materialCatalogService } from '../../../shared/services/materialCatalogService.js';
import { ApiError } from '../../../shared/http/apiError.js';
import { PURCHASE_CONFIG } from '../purchaseConfig.js';
import type { LookupItem } from '../../../shared/lookup.js';
import type { PurchaseResource } from '../purchase.js';

const props = defineProps<{ code: string; supplier: LookupItem; resource: PurchaseResource }>();
const emit = defineEmits<{ close: []; registered: [item: LookupItem]; denied: [status: number] }>();
const itemId = ref('');
const submitting = ref(false);
const error = ref('');
const items = useRemoteLookup(
    (search, page, signal) => materialCatalogService.list(props.resource, { search, page }, signal),
    computed(() => !submitting.value),
);
const item = useSelectedOption(items.items, () => itemId.value);

const register = async () => {
    const selected = item.value;
    if (!selected || selected.isDisabled || submitting.value) return;

    submitting.value = true;
    error.value = '';

    try {
        await materialCatalogService.registerBarcode(props.resource, {
            supplierId: props.supplier.id,
            materialId: selected.id,
            code: props.code,
        });
        emit('registered', selected);
    } catch (cause) {
        if (cause instanceof ApiError && [401, 403].includes(cause.status))
            emit('denied', cause.status);

        error.value = cause instanceof Error ? cause.message : 'No se pudo vincular el código.';
    } finally {
        submitting.value = false;
    }
};
</script>

<template>
    <EditorDialog
        title="Vincular código de proveedor"
        :context="supplier.title"
        :max-width="520"
        :is-submitting="submitting"
        :is-submit-disabled="!item || item.isDisabled"
        :message="error"
        submit-label="Vincular código"
        @close="emit('close')"
        @submit="register"
    >
        <VTextField
            label="Código del proveedor"
            :model-value="code"
            readonly
        />
        <RemoteSelect
            v-model="itemId"
            :label="PURCHASE_CONFIG[resource].item"
            :state="items.state.value"
            :initial-option="item"
            :is-disabled="submitting"
            @search="items.updateSearch"
            @more="items.loadMore"
            @retry="items.retry"
        />
    </EditorDialog>
</template>
