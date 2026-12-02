<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { VSelect } from 'vuetify/components/VSelect';
import { VTextarea } from 'vuetify/components/VTextarea';
import { FORM_FIELD_LIMITS } from '@nexus/input-validation';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import { useDocumentRead } from '../../../shared/composables/useDocumentRead.js';
import { useRecordSave } from '../../../shared/composables/useRecordSave.js';
import { ApiError } from '../../../shared/http/apiError.js';
import { clientMergeService } from '../services/clientMergeService.js';

const emit = defineEmits<{ close: []; merged: [message: string] }>();
const { onDenied } = usePageAccess();

const reportDenied = (cause: unknown) => {
    if (cause instanceof ApiError && [401, 403].includes(cause.status)) onDenied(cause.status);
};

const groupKey = ref('');
const sourceId = ref('');
const targetId = ref('');
const reason = ref('');
const page = ref(1);
const groups = useDocumentRead({
    request: clientMergeService.groups,
    onError: reportDenied,
    errorMessage: 'No se pudieron consultar los duplicados.',
});
const preview = useDocumentRead({
    request: (id, signal) => clientMergeService.preview(id, targetId.value, signal),
    onError: reportDenied,
    errorMessage: 'No se pudo generar la vista previa.',
});
const save = useRecordSave<Awaited<ReturnType<typeof clientMergeService.merge>>>({
    fields: [],
    setErrors: () => {},
    onSaved: ({ message }) => emit('merged', message),
    onDenied,
});

const groupOptions = computed(() =>
    (groups.document.value?.groups ?? []).map((clients) => ({
        value: clients[0]!.id,
        title: clients.map((client) => client.name).join(' / '),
        clients,
    })),
);
const clients = computed(
    () => groupOptions.value.find((option) => option.value === groupKey.value)?.clients ?? [],
);
const clientOptions = computed(() => {
    const nameCounts = new Map<string, number>();
    for (const { name } of clients.value) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);

    return clients.value.map((client) => ({
        ...client,
        title:
            nameCounts.get(client.name) === 1
                ? client.name
                : `${client.name} · ${client.advisorName || 'Sin asesor'} · ${client.issues} salidas · ${client.id}`,
    }));
});
const destinations = computed(() => clientOptions.value.filter(({ isActive }) => isActive));
const sources = computed(() => clientOptions.value.filter(({ id }) => id !== targetId.value));
const plan = preview.document;
const count = computed(() =>
    plan.value
        ? plan.value.counts.materials + plan.value.counts.consumables + plan.value.counts.wastes
        : 0,
);
const isWorking = computed(
    () => save.isSubmitting.value || preview.isReading.value || groups.isReading.value,
);
const canPreview = computed(
    () => !!sourceId.value && !!targetId.value && sourceId.value !== targetId.value,
);

watch(
    groupKey,
    () => {
        sourceId.value = '';
        targetId.value = '';
    },
    { flush: 'sync' },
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

const loadGroups = (next: number) => {
    page.value = next;
    groupKey.value = '';
    groups.close();
    return groups.load(String(next));
};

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
            return await clientMergeService.merge(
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

onMounted(() => void loadGroups(1));
</script>

<template>
    <RecordEditorDialog
        title="Revisar duplicados"
        eyebrow="CLIENTES"
        submit-label="Unificar clientes"
        :show-submit="!!plan"
        :is-submit-disabled="isWorking || !reason.trim()"
        :message="save.message.value || preview.readError.value || groups.readError.value"
        :is-submitting="save.isSubmitting.value"
        :is-conflicted="false"
        @close="emit('close')"
        @submit="submit"
    >
        <p
            v-if="groups.isReading.value"
            role="status"
        >
            Buscando clientes duplicados…
        </p>
        <p v-else-if="groups.document.value && groupOptions.length === 0">
            No hay nombres duplicados en esta página.
        </p>
        <VBtn
            v-if="groups.canRetry.value"
            type="button"
            variant="outlined"
            @click="loadGroups(page)"
        >
            Reintentar consulta
        </VBtn>
        <template v-if="groupOptions.length">
            <VSelect
                v-model="groupKey"
                label="Grupo de clientes"
                :items="groupOptions"
                :disabled="isWorking"
            />
            <ul v-if="clients.length">
                <li
                    v-for="client in clients"
                    :key="client.id"
                >
                    <strong>{{ client.name }}</strong>
                    · {{ client.isActive ? 'Activo' : 'Inactivo' }} ·
                    {{ client.advisorName || 'Sin asesor asignado' }} · {{ client.issues }} salidas
                </li>
            </ul>
            <template v-if="clients.length && destinations.length">
                <VSelect
                    v-model="targetId"
                    label="Cliente que se conserva"
                    :items="destinations"
                    item-title="title"
                    item-value="id"
                    :disabled="isWorking"
                />
                <VSelect
                    v-model="sourceId"
                    label="Cliente duplicado que se retira"
                    :items="sources"
                    item-title="title"
                    item-value="id"
                    :disabled="isWorking || !targetId"
                />
                <VBtn
                    type="button"
                    variant="outlined"
                    :disabled="!canPreview || isWorking"
                    @click="review"
                >
                    Revisar salidas
                </VBtn>
            </template>
            <p v-else-if="clients.length">
                Activa el cliente que quieras conservar antes de unificar este grupo.
            </p>
        </template>
        <div
            v-if="page > 1 || groups.document.value?.hasMore"
            class="d-flex flex-wrap ga-2"
        >
            <VBtn
                type="button"
                variant="text"
                :disabled="page === 1 || isWorking"
                @click="loadGroups(page - 1)"
            >
                Anterior
            </VBtn>
            <VBtn
                type="button"
                variant="text"
                :disabled="!groups.document.value?.hasMore || isWorking"
                @click="loadGroups(page + 1)"
            >
                Siguiente
            </VBtn>
        </div>
        <template v-if="plan">
            <p>
                Se retirará
                <strong>{{ plan.source.name }}</strong>
                y las salidas se vincularán a
                <strong>{{ plan.target.name }}</strong>
                .
            </p>
            <p>
                {{ plan.counts.materials }} de Materiales, {{ plan.counts.consumables }} de
                Consumibles y {{ plan.counts.wastes }} de Mermas.
                <span v-if="count > plan.issues.length">
                    Se muestran los primeros {{ plan.issues.length }} folios.
                </span>
            </p>
            <ul v-if="plan.issues.length">
                <li
                    v-for="issue in plan.issues"
                    :key="issue.id"
                >
                    {{ issue.folio }} · {{ issue.before }}
                    <span v-if="issue.before !== issue.after">→ {{ issue.after }}</span>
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
