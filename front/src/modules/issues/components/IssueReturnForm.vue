<script setup lang="ts">
import { VTextField } from 'vuetify/components/VTextField';
import { VTextarea } from 'vuetify/components/VTextarea';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { VAlert } from 'vuetify/components/VAlert';
import { VSelect } from 'vuetify/components/VSelect';
import { isPiecePresentation } from '@nexus/piece-quantity';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import { numberText } from '../../../shared/utils/formatNumbers.js';
import type { IssueReturnSource } from '../composables/useIssueReturn.js';

defineProps<{
    context: string;
    eyebrow: string;
    presentation: string;
    supplied: number;
    returned: number;
    available: number;
    values: { returnQuantity: string; observations: string };
    errors: Partial<Record<'returnQuantity' | 'observations', string>>;
    message: string;
    isSubmitting: boolean;
    isConflicted: boolean;
    isHistorical?: boolean;
    physicalReturnConfirmed?: boolean;
    physicalReturnError?: string;
    sources: IssueReturnSource[];
    sourceMovementDetailId: string;
    sourceError?: string;
    isStrip?: boolean;
}>();
const emit = defineEmits<{
    update: [field: 'returnQuantity' | 'observations', value: string];
    blur: [field: 'returnQuantity' | 'observations'];
    submit: [];
    close: [];
    reload: [];
    confirmPhysicalReturn: [value: boolean];
    selectSource: [id: string];
}>();

const sourceTitle = ({ id, date, quantity }: IssueReturnSource) => {
    const source = date
        ? `${new Date(date).toLocaleString('es-MX')} · ${id.slice(0, 8)}`
        : 'Surtido histórico con costo sin verificar';
    return `${source} · Disponible: ${numberText(quantity)}`;
};
</script>

<template>
    <RecordEditorDialog
        title="Devolver detalle de salida"
        :eyebrow="eyebrow"
        :context="context"
        :message="message"
        :is-submitting="isSubmitting"
        :is-conflicted="isConflicted"
        submit-label="Devolver"
        close-label="Regresar"
        @submit="emit('submit')"
        @close="emit('close')"
        @reload="emit('reload')"
    >
        <h3>Devolución del detalle</h3>
        <VAlert
            v-if="isHistorical"
            type="info"
            variant="tonal"
            class="mb-4"
        >
            Esta salida fue regularizada por entrega histórica. Registra únicamente material que
            entra físicamente al almacén ahora.
        </VAlert>
        <VCheckbox
            v-if="isHistorical"
            :model-value="physicalReturnConfirmed"
            label="Confirmo que esta cantidad está entrando físicamente al almacén ahora."
            :error-messages="physicalReturnError"
            :disabled="isSubmitting"
            @update:model-value="emit('confirmPhysicalReturn', $event === true)"
        />
        <VSelect
            v-if="sources.length"
            label="Surtido de origen"
            :items="sources"
            :item-title="sourceTitle"
            item-value="id"
            :model-value="sourceMovementDetailId || null"
            :error-messages="sourceError"
            :disabled="isSubmitting"
            @update:model-value="emit('selectSource', $event ?? '')"
        />
        <VTextField
            :label="isStrip ? 'Altura de la tira a devolver (m lineales)' : 'Cantidad a devolver'"
            type="number"
            :min="isPiecePresentation(presentation) ? 1 : 0.01"
            :max="available"
            :step="isPiecePresentation(presentation) ? 1 : 0.01"
            :model-value="values.returnQuantity"
            :error-messages="errors.returnQuantity"
            :disabled="isSubmitting"
            :readonly="isStrip"
            @update:model-value="emit('update', 'returnQuantity', $event ?? '')"
            @blur="emit('blur', 'returnQuantity')"
        />
        <VTextarea
            label="Observaciones"
            rows="3"
            :model-value="values.observations"
            :error-messages="errors.observations"
            :disabled="isSubmitting"
            @update:model-value="emit('update', 'observations', $event ?? '')"
            @blur="emit('blur', 'observations')"
        />
        <h3>Cantidades del detalle</h3>
        <dl
            aria-label="Cantidades del detalle"
            class="return-totals"
        >
            <div>
                <dt>Cantidad surtida</dt>
                <dd>{{ numberText(supplied) }}</dd>
            </div>
            <div>
                <dt>Cantidad devuelta</dt>
                <dd>{{ numberText(returned) }}</dd>
            </div>
            <div>
                <dt>Disponible para devolver</dt>
                <dd>{{ numberText(available) }}</dd>
            </div>
        </dl>
    </RecordEditorDialog>
</template>

<style scoped>
.return-totals {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 1rem;
}
.return-totals div {
    padding: 1rem;
    background: rgba(var(--v-theme-primary), 0.06);
    border-radius: 0.75rem;
}
dt {
    font-size: 0.85rem;
}
dd {
    margin: 0.5rem 0 0;
    font-weight: 700;
}
</style>
