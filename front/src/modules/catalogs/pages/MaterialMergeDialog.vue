<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { FORM_FIELD_LIMITS } from '@nexus/input-validation';
import { VAlert } from 'vuetify/components/VAlert';
import { VBtn } from 'vuetify/components/VBtn';
import { VTextarea } from 'vuetify/components/VTextarea';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import { useDocumentRead } from '../../../shared/composables/useDocumentRead.js';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useRecordSave } from '../../../shared/composables/useRecordSave.js';
import { ApiError } from '../../../shared/http/apiError.js';
import { catalogService } from '../services/catalogService.js';
import { materialMergeService, readMaterialMergeOption } from '../services/materialMergeService.js';

const emit = defineEmits<{ close: []; merged: [message: string] }>();
const { onDenied } = usePageAccess();
const reportDenied = (cause: unknown) => {
    if (cause instanceof ApiError && [401, 403].includes(cause.status)) onDenied(cause.status);
};
const requestMaterials = async (search: string, pageNumber: number, signal: AbortSignal) => {
    try {
        const result = await catalogService.list(
            'materials',
            {
                search,
                page: pageNumber,
                length: 20,
                type: '',
                presentationId: '',
                unitMeasureId: '',
            },
            signal,
        );
        return {
            data: result.data.map(readMaterialMergeOption),
            recordsTotal: result.recordsTotal,
            recordsFiltered: result.recordsFiltered,
        };
    } catch (cause) {
        reportDenied(cause);
        throw cause;
    }
};

const lookupEnabled = ref(true);
const sourceLookup = useRemoteLookup(requestMaterials, lookupEnabled);
const targetLookup = useRemoteLookup(requestMaterials, lookupEnabled);
const sourceId = ref('');
const targetId = ref('');
const reason = ref('');
const preview = useDocumentRead({
    request: (id: string, signal: AbortSignal) =>
        materialMergeService.preview(id, targetId.value, signal),
    onError: reportDenied,
    errorMessage: 'No se pudo generar la vista previa.',
});
const save = useRecordSave<Awaited<ReturnType<typeof materialMergeService.merge>>>({
    fields: [],
    setErrors: () => {},
    onSaved: ({ message }) => emit('merged', message),
    onDenied,
});
const sourceState = computed(() => ({
    ...sourceLookup.state.value,
    items: sourceLookup.state.value.items.map((item) => ({
        ...item,
        isDisabled: item.id === targetId.value,
    })),
}));
const targetState = computed(() => ({
    ...targetLookup.state.value,
    items: targetLookup.state.value.items.map((item) => ({
        ...item,
        isDisabled: item.id === sourceId.value,
    })),
}));
const plan = computed(() => preview.document.value);
const references = computed(() => {
    const labels: Record<string, string> = {
        goodsReceiptDetails: 'Detalles de recepción',
        goodsIssueDetails: 'Detalles de salida',
        movementDetails: 'Movimientos',
        stockAdjustmentDetails: 'Ajustes de stock',
        goodsReceiptDetailChanges: 'Correcciones de recepción',
        goodsIssueReturns: 'Devoluciones',
        wasteRolls: 'Mermas relacionadas',
    };
    return Object.entries(plan.value?.references ?? {})
        .filter(([, count]) => count > 0)
        .map(([key, count]) => ({ label: labels[key] ?? key, count }));
});
const isWorking = computed(
    () =>
        save.isSubmitting.value ||
        preview.isReading.value ||
        sourceLookup.isLoading.value ||
        targetLookup.isLoading.value,
);
const canPreview = computed(
    () => !!sourceId.value && !!targetId.value && sourceId.value !== targetId.value,
);

watch(
    [sourceId, targetId],
    () => {
        preview.close();
        save.message.value = '';
        reason.value = '';
    },
    { flush: 'sync' },
);

const review = () => {
    save.message.value = '';
    if (canPreview.value && !isWorking.value) {
        preview.close();
        return preview.load(sourceId.value);
    }
};
const submit = () => {
    const reviewed = plan.value;
    const motive = reason.value.trim();
    if (!reviewed || !motive || isWorking.value) return;

    return save.execute(async (signal) => {
        try {
            return await materialMergeService.merge(
                reviewed.source.id,
                reviewed.target.id,
                reviewed.revision,
                motive,
                signal,
            );
        } catch (cause) {
            if (cause instanceof ApiError && cause.status === 409) preview.close();
            throw cause;
        }
    });
};
</script>

<template>
    <RecordEditorDialog
        title="Unificar artículos"
        eyebrow="ALMACÉN"
        submit-label="Confirmar unificación"
        :show-submit="!!plan"
        :is-submit-disabled="isWorking || !reason.trim()"
        :message="save.message.value || preview.readError.value"
        :is-submitting="save.isSubmitting.value"
        :is-conflicted="false"
        @close="emit('close')"
        @submit="submit"
    >
        <p>
            Selecciona manualmente el artículo que se retirará y el que se conservará. Sólo se
            pueden unificar artículos con el mismo tipo, presentación, unidad y medidas.
        </p>
        <RemoteSelect
            v-model="sourceId"
            label="Artículo que se retirará"
            :state="sourceState"
            :is-disabled="isWorking"
            @search="sourceLookup.updateSearch"
            @more="sourceLookup.loadMore"
            @retry="sourceLookup.retry"
        />
        <RemoteSelect
            v-model="targetId"
            label="Artículo que se conservará"
            :state="targetState"
            :is-disabled="isWorking"
            @search="targetLookup.updateSearch"
            @more="targetLookup.loadMore"
            @retry="targetLookup.retry"
        />
        <VBtn
            type="button"
            variant="outlined"
            :disabled="!canPreview || isWorking"
            @click="review"
        >
            Revisar unificación
        </VBtn>
        <template v-if="plan">
            <VAlert type="info">
                Se retirará
                <strong>{{ plan.source.name }}</strong>
                y se conservará
                <strong>{{ plan.target.name }}</strong>
                . La vista previa se invalida si cambian los registros antes de confirmar.
            </VAlert>
            <p v-if="plan.skuToRetain">
                SKU que se conservará: {{ plan.skuToRetain }}. Si ambos artículos tienen SKU,
                prevalece el del artículo conservado.
            </p>
            <p>
                {{ plan.offers.moved }} ofertas se transferirán y {{ plan.offers.combined }} se
                consolidarán por proveedor. Las existencias y cantidades convertidas se suman; se
                conservan los máximos de costo y stock mínimo, y la oferta queda activa si
                cualquiera lo estaba.
            </p>
            <ul v-if="plan.offers.combinations.length">
                <li
                    v-for="offer in plan.offers.combinations"
                    :key="offer.supplierName"
                >
                    {{ offer.supplierName }}: {{ offer.sourceStock }} + {{ offer.targetStock }} =
                    {{ offer.resultingStock }}
                </li>
            </ul>
            <p>Se reasignarán {{ plan.affectedReferences }} referencias al artículo conservado.</p>
            <ul v-if="references.length">
                <li
                    v-for="reference in references"
                    :key="reference.label"
                >
                    {{ reference.label }}: {{ reference.count }}
                </li>
            </ul>
            <VTextarea
                v-model="reason"
                label="Motivo de la unificación"
                :maxlength="FORM_FIELD_LIMITS.OBSERVATIONS"
                :disabled="isWorking"
            />
        </template>
    </RecordEditorDialog>
</template>
