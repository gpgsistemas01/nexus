<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { PURCHASE_DETAIL_LABELS } from '../purchaseConfig.js';
import DetailEntryRow from '../../../shared/components/DetailEntryRow.vue';
import { VTextField } from 'vuetify/components/VTextField';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { VBtn } from 'vuetify/components/VBtn';
import { DECIMAL_INPUT_FORMAT } from '@nexus/input-validation';
import { isPiecePresentation } from '@nexus/piece-quantity';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import WrappingTextField from '../../../shared/components/WrappingTextField.vue';
import type { LookupItem, LookupState } from '../../../shared/lookup.js';

const props = defineProps<{
    columns: string[];
    itemLabel: string;
    values: { materialId: string; quantity: string; costPerUnitType: string };
    errors: Partial<Record<'materialId' | 'quantity' | 'costPerUnitType', string>>;
    items: LookupState;
    selected?: LookupItem;
    presentation: string;
    costIsTotal?: boolean;
    costTotalByArea?: boolean;
    canCostByArea?: boolean;
    automaticTotalCost?: boolean;
    isDisabled: boolean;
    isReadingCode: boolean;
    canRead: boolean;
    canCreate: boolean;
}>();
const emit = defineEmits<{
    update: [field: 'materialId' | 'quantity' | 'costPerUnitType', value: string];
    blur: [field: 'materialId' | 'quantity' | 'costPerUnitType'];
    search: [value: string];
    more: [];
    retry: [];
    create: [search: string];
    add: [];
    'update:costIsTotal': [value: boolean];
    'update:costTotalByArea': [value: boolean];
}>();

const isDetailDisabled = computed(
    () =>
        props.isDisabled ||
        props.isReadingCode ||
        !props.canRead ||
        !props.selected ||
        props.selected.id !== props.values.materialId ||
        props.selected.isDisabled === true,
);
const row = useTemplateRef<InstanceType<typeof DetailEntryRow>>('row');
const articleSelect = useTemplateRef<InstanceType<typeof RemoteSelect>>('articleSelect');
const quantityField = useTemplateRef<InstanceType<typeof VTextField>>('quantityField');
defineExpose({
    focusError: () => row.value?.focusError(),
    focusArticle: () => articleSelect.value?.focus(),
    focusQuantity: () => quantityField.value?.focus(),
});
</script>

<template>
    <DetailEntryRow
        ref="row"
        :columns="columns"
        :selected="selected"
        @keydown.enter.prevent="!isDetailDisabled && emit('add')"
    >
        <template #sku>
            <slot name="sku" />
        </template>
        <template #name="{ article }">
            <RemoteSelect
                ref="articleSelect"
                :label="itemLabel"
                :model-value="values.materialId"
                :state="items"
                :error="errors.materialId"
                :initial-option="selected"
                :selected-title="String(article.name ?? '')"
                :is-disabled="isDisabled || !canRead"
                :hint="!canRead ? 'Sin permiso para consultar este inventario.' : ''"
                :create-label="canCreate ? `Registrar ${itemLabel.toLowerCase()}` : undefined"
                @create="emit('create', $event)"
                @update:model-value="emit('update', 'materialId', $event)"
                @blur="emit('blur', 'materialId')"
                @search="emit('search', $event)"
                @more="emit('more')"
                @retry="emit('retry')"
            />
        </template>
        <template #quantity>
            <VTextField
                ref="quantityField"
                label="Cantidad"
                type="number"
                :min="isPiecePresentation(presentation) ? 1 : DECIMAL_INPUT_FORMAT.minimumPositive"
                :step="isPiecePresentation(presentation) ? 1 : 0.01"
                :model-value="values.quantity"
                :error-messages="errors.quantity"
                :disabled="isDetailDisabled"
                @update:model-value="emit('update', 'quantity', $event ?? '')"
                @blur="emit('blur', 'quantity')"
            />
        </template>
        <template #costPerUnitType>
            <VTextField
                hint="Sin IVA"
                type="number"
                min="0"
                step="0.000001"
                :model-value="values.costPerUnitType"
                :error-messages="errors.costPerUnitType"
                :disabled="isDetailDisabled"
                @update:model-value="emit('update', 'costPerUnitType', $event ?? '')"
                @blur="emit('blur', 'costPerUnitType')"
            >
                <template #label>
                    <span
                        class="cost-label-short"
                        aria-hidden="true"
                    />
                    <span class="cost-label">{{ PURCHASE_DETAIL_LABELS.costPerPresentation }}</span>
                </template>
            </VTextField>
        </template>
        <template #presentation>
            <WrappingTextField
                label="Presentación"
                :model-value="presentation"
                :disabled="isDetailDisabled"
                readonly
            />
        </template>
        <template #costScope>
            <VCheckbox
                label="Usar el costo por presentación como costo total"
                :hint="
                    automaticTotalCost
                        ? 'Automático para KILOGRAMOS y METRO LINEAL con medidas 1 × 1. Costo unitario = costo total sin IVA ÷ cantidad comprada.'
                        : 'Marque si el costo por presentación cubre toda la cantidad comprada. El costo unitario se obtiene dividiendo entre esa cantidad.'
                "
                :model-value="costIsTotal ?? false"
                :disabled="isDetailDisabled || automaticTotalCost"
                @update:model-value="emit('update:costIsTotal', $event === true)"
            />
            <VCheckbox
                v-if="costIsTotal && canCostByArea"
                label="Calcular costo por m²"
                hint="Divide el importe total sin IVA entre los m² recibidos y conserva el importe del comprobante."
                :model-value="costTotalByArea"
                :disabled="isDetailDisabled"
                @update:model-value="emit('update:costTotalByArea', $event === true)"
            />
        </template>
        <template #actions>
            <VBtn
                block
                variant="outlined"
                prepend-icon="$plus"
                :disabled="isDetailDisabled"
                @click="emit('add')"
            >
                Agregar
            </VBtn>
        </template>
    </DetailEntryRow>
</template>

<style scoped>
@media (min-width: 600px) {
    .cost-label-short::before {
        content: 'Costo';
    }
    .cost-label {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }
}
</style>
