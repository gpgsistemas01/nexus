<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { FORM_FIELD_LIMITS } from '@nexus/input-validation';
import { VBtn } from 'vuetify/components/VBtn';
import { VTextarea } from 'vuetify/components/VTextarea';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import { useDocumentRead } from '../../../shared/composables/useDocumentRead.js';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useRecordSave } from '../../../shared/composables/useRecordSave.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { ApiError } from '../../../shared/http/apiError.js';
import type { ArticleFilters } from '../catalog.js';
import { catalogService } from '../services/catalogService.js';
import { materialMergeService, readMaterialMergeOption } from '../services/materialMergeService.js';

const emit = defineEmits<{ close: []; merged: [message: string] }>();
const { onDenied } = usePageAccess();

const reportDenied = (cause: unknown) => {
    if (cause instanceof ApiError && [401, 403].includes(cause.status)) onDenied(cause.status);
};

const requestMaterials = async (
    search: string,
    pageNumber: number,
    signal: AbortSignal,
    filters: Partial<ArticleFilters> = {},
) => {
    try {
        const result = await catalogService.list(
            'materials',
            {
                search,
                page: pageNumber,
                length: 20,
                ...filters,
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

const sourceId = ref('');
const targetId = ref('');
const sourceLookup = useRemoteLookup(requestMaterials, ref(true));
const sourceOption = useSelectedOption(sourceLookup.items, () => sourceId.value);
const targetLookup = useRemoteLookup(
    (search, page, signal) => {
        const source = sourceOption.value?.data;
        const type = source?.type;
        return requestMaterials(search, page, signal, {
            type: type === 'MATERIAL' || type === 'CONSUMABLE' ? type : '',
            presentationId: String(source?.presentationId ?? ''),
            unitMeasureId: String(source?.unitMeasureId ?? ''),
        });
    },
    computed(() => !!sourceOption.value),
    { dependency: sourceId },
);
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
const targetState = computed(() => {
    const source = sourceOption.value;
    const state = targetLookup.state.value;
    if (!source) return state;

    return {
        ...state,
        items: state.items.map((item) => {
            const isSource = item.id === source.id;
            const sameDimensions =
                item.data.base === source.data.base && item.data.height === source.data.height;
            if (!isSource && sameDimensions) return item;

            const restriction = isSource ? 'Artículo que se retirará' : 'Medidas distintas';
            return { ...item, subtitle: `${item.subtitle} · ${restriction}`, isDisabled: true };
        }),
    };
});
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
const isWorking = computed(() => save.isSubmitting.value || preview.isReading.value);
const canPreview = computed(
    () => !!sourceId.value && !!targetId.value && sourceId.value !== targetId.value,
);

watch(sourceId, () => {
    targetId.value = '';
});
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
            Elige qué artículo se retirará y cuál conservará sus existencias e historial. Ambos
            deben tener el mismo tipo, presentación, unidad y medidas.
        </p>
        <RemoteSelect
            v-model="sourceId"
            label="Artículo que se retirará"
            :state="sourceLookup.state.value"
            :is-disabled="isWorking"
            @search="sourceLookup.updateSearch"
            @more="sourceLookup.loadMore"
            @retry="sourceLookup.retry"
        />
        <RemoteSelect
            :key="sourceId"
            v-model="targetId"
            label="Artículo que se conservará"
            :state="targetState"
            :is-disabled="isWorking || !sourceOption"
            :hint="!sourceOption ? 'Primero elige el artículo que se retirará.' : undefined"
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
            <dl class="merge-preview">
                <div>
                    <dt>Se retira</dt>
                    <dd>{{ plan.source.name }}</dd>
                    <dd>ID …{{ plan.source.id.slice(-8) }}</dd>
                </div>
                <div>
                    <dt>Se conserva</dt>
                    <dd>{{ plan.target.name }}</dd>
                    <dd>ID …{{ plan.target.id.slice(-8) }}</dd>
                </div>
            </dl>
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

<style scoped>
.merge-preview {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
    gap: 0.75rem;
    margin: 0;
}
.merge-preview > div {
    border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
    border-radius: 0.5rem;
    padding: 0.75rem;
    overflow-wrap: anywhere;
}
.merge-preview dt {
    font-weight: 700;
}
.merge-preview dd {
    margin: 0;
}
</style>
