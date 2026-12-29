<script setup lang="ts">
import { computed, defineAsyncComponent, ref, shallowRef } from 'vue';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { PERMISSIONS } from '@nexus/permissions';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import EditorDialog from '../../../shared/components/EditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { initialRecordQuery } from '../../../shared/list.js';
import { showSuccess } from '../../../shared/ui/feedback.js';
import { inventoryLabels } from '../inventoryDisplay.js';
import { inventoryService } from '../services/inventoryService.js';
import type { InventoryResource, InventoryRow, EditorTarget } from '../inventory.js';

const props = defineProps<{ resource: InventoryResource; isDisabled: boolean }>();
const emit = defineEmits<{ applied: [] }>();
const InventoryEditorPage = defineAsyncComponent(() => import('./InventoryEditorPage.vue'));
const { session, has, onDenied } = usePageAccess();
const canAdjust = computed(() => has(PERMISSIONS.INVENTORY_ADJUST_STOCK_MANUAL));
const isOpen = ref(false);
const target = shallowRef<EditorTarget | null>(null);

const options = useRemoteLookup(
    async (search, page, signal) => {
        const result = await inventoryService.list(
            props.resource,
            { ...initialRecordQuery(), search, page, supplierId: '' },
            signal,
        );

        return {
            ...result,
            data: result.data.map((row) => ({
                id: row.id,
                title: [
                    row.name,
                    row.base != null && row.height != null ? `${row.base} × ${row.height}` : null,
                    row.presentation,
                ]
                    .filter(Boolean)
                    .join(' · '),
                subtitle: `${row.supplierName} · Stock actual: ${row.currentStock ?? '—'}`,
                data: { row },
            })),
        };
    },
    computed(() => canAdjust.value && isOpen.value && !target.value),
    { preload: true },
);

const select = (id: string) => {
    const option = options.items.value.find((item) => item.id === id);
    if (option) target.value = { action: 'stock', row: option.data.row as InventoryRow };
};

const close = () => {
    isOpen.value = false;
    target.value = null;
};

const saved = () => {
    close();
    emit('applied');
    void showSuccess('Ajuste de inventario aplicado.');
};
</script>

<template>
    <template v-if="canAdjust">
        <VCheckbox
            label="Ajuste de inventario"
            :model-value="isOpen"
            :disabled="isDisabled"
            density="compact"
            hide-details
            @update:model-value="isOpen = $event === true"
        />
        <InventoryEditorPage
            v-if="target && session.user.value"
            :resource="resource"
            :target="target"
            :user-id="session.user.value.id"
            @close="close"
            @saved="saved"
            @reload="target = null"
            @unauthorized="onDenied(401)"
        />
        <EditorDialog
            v-else-if="isOpen"
            title="Ajuste de inventario"
            :max-width="640"
            :is-submitting="false"
            :show-submit="false"
            @close="close"
        >
            <RemoteSelect
                :label="inventoryLabels(resource).name"
                model-value=""
                :state="options.state.value"
                @update:model-value="select"
                @search="options.updateSearch"
                @more="options.loadMore"
                @retry="options.retry"
            />
        </EditorDialog>
    </template>
</template>
