<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { isRecord } from '../../../shared/utils/isRecord.js';
import DetailEntryRow from '../../../shared/components/DetailEntryRow.vue';
import { VTextField } from 'vuetify/components/VTextField';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { VBtn } from 'vuetify/components/VBtn';
import { VChip } from 'vuetify/components/VChip';
import { VListItem } from 'vuetify/components/VList';
import { isPiecePresentation } from '@nexus/piece-quantity';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import WrappingTextField from '../../../shared/components/WrappingTextField.vue';
import type { LookupItem, LookupState } from '../../../shared/lookup.js';

const props = defineProps<{
    columns: string[];
    label: string;
    values: { itemId: string; quantity: string };
    errors: Partial<Record<'itemId' | 'quantity', string>>;
    state: LookupState;
    selected?: LookupItem;
    presentation: string;
    isDisabled: boolean;
    isReadingCode: boolean;
    minimum: string;
    isRoll: boolean;
    isStrip: boolean;
    directUnit: string;
    showMode: boolean;
    modeSelected: boolean;
    canEnterQuantity: boolean;
    rollBase: number;
    rollLength: number;
}>();
const emit = defineEmits<{
    update: [field: 'itemId' | 'quantity', value: string];
    search: [value: string, opened?: boolean];
    menu: [isOpen: boolean];
    more: [];
    retry: [];
    add: [];
    mode: [value: boolean];
}>();
const wholeQuantity = computed(
    () => isPiecePresentation(props.presentation) || (props.isRoll && !props.isStrip),
);
const quantityLabel = computed(() =>
    props.isStrip
        ? 'Altura de la tira (m lineales)'
        : props.directUnit
          ? `Cantidad solicitada (${props.directUnit})`
          : 'Cantidad',
);
const supplierName = computed(() => {
    const supplier = props.selected?.data.supplier;
    return isRecord(supplier) ? String(supplier.tradeName ?? '') : '';
});
const row = useTemplateRef<InstanceType<typeof DetailEntryRow>>('row');
const articleSelect = useTemplateRef<InstanceType<typeof RemoteSelect>>('articleSelect');
const quantityField = useTemplateRef<InstanceType<typeof VTextField>>('quantityField');
const modeField = useTemplateRef<InstanceType<typeof VCheckbox>>('modeField');
defineExpose({
    focusError: () => row.value?.focusError(),
    focusArticle: () => articleSelect.value?.focus(),
    focusQuantity: () => (quantityField.value ?? modeField.value)?.focus(),
});
</script>

<template>
    <DetailEntryRow
        ref="row"
        :columns="columns"
        :selected="selected"
        @keydown.enter.prevent="!isDisabled && !isReadingCode && emit('add')"
    >
        <template #sku>
            <slot name="sku" />
        </template>
        <template #name="{ article }">
            <RemoteSelect
                ref="articleSelect"
                :label="label"
                :model-value="values.itemId"
                :state="state"
                :initial-option="selected"
                :selected-title="String(article.name ?? '')"
                :error="errors.itemId"
                :is-disabled="isDisabled"
                @update:model-value="emit('update', 'itemId', $event)"
                @search="(value, opened) => emit('search', value, opened)"
                @menu="emit('menu', $event)"
                @more="emit('more')"
                @retry="emit('retry')"
            >
                <template #item="{ props: itemProps, item }">
                    <VListItem
                        v-bind="itemProps"
                        :subtitle="undefined"
                        class="issue-stock-option"
                    >
                        <template #title>
                            <div class="issue-stock-option__row">
                                <span class="issue-stock-option__identity">
                                    {{ item.title }}
                                </span>
                                <VChip
                                    v-if="item.subtitle"
                                    class="issue-stock-option__stock"
                                    color="primary"
                                    density="compact"
                                    size="small"
                                    variant="tonal"
                                >
                                    {{ item.subtitle }}
                                </VChip>
                            </div>
                        </template>
                    </VListItem>
                </template>
            </RemoteSelect>
            <small
                v-if="supplierName"
                class="d-block mt-1 text-medium-emphasis"
            >
                {{ supplierName }}
            </small>
        </template>
        <template #quantity>
            <WrappingTextField
                v-if="isStrip"
                label="Base del rollo (m)"
                :model-value="String(rollBase)"
                readonly
            />
            <VTextField
                v-if="canEnterQuantity"
                ref="quantityField"
                :label="quantityLabel"
                :suffix="isRoll && !isStrip ? 'rollos' : undefined"
                type="number"
                :min="wholeQuantity ? 1 : minimum"
                :step="wholeQuantity ? 1 : 0.01"
                :max="isStrip ? rollLength : undefined"
                :model-value="values.quantity"
                :error-messages="errors.quantity"
                :disabled="isDisabled || isReadingCode"
                @update:model-value="emit('update', 'quantity', $event ?? '')"
            />
        </template>
        <template #presentation>
            <WrappingTextField
                label="Presentación"
                :model-value="presentation"
                readonly
            />
            <VCheckbox
                v-if="showMode"
                ref="modeField"
                :label="
                    isRoll
                        ? 'Cortar tira'
                        : directUnit === 'kg'
                          ? 'Solicitar en kg'
                          : 'Solicitar en metros lineales'
                "
                :model-value="modeSelected"
                :disabled="isDisabled"
                hide-details
                @update:model-value="emit('mode', $event === true)"
            />
        </template>
        <template #actions>
            <VBtn
                type="button"
                block
                prepend-icon="$plus"
                variant="outlined"
                :disabled="isDisabled || isReadingCode || !canEnterQuantity"
                @click="emit('add')"
            >
                Agregar
            </VBtn>
        </template>
    </DetailEntryRow>
</template>

<style scoped>
.issue-stock-option__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-width: 0;
}

.issue-stock-option__identity {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.issue-stock-option__stock {
    flex: 0 0 auto;
}
</style>
