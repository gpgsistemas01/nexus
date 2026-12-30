<script setup lang="ts">
import { normalizeClientName } from '@nexus/client-names';
import { computed } from 'vue';
import { VRow, VCol } from 'vuetify/components/VGrid';
import WrappingTextField from '../../../shared/components/WrappingTextField.vue';
import DateField from '../../../shared/components/DateField.vue';
import { VTextarea } from 'vuetify/components/VTextarea';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { VAlert } from 'vuetify/components/VAlert';
import { VSelect } from 'vuetify/components/VSelect';
import { FORM_FIELD_LIMITS } from '@nexus/input-validation';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import IssueDetailsTable from './IssueDetailsTable.vue';
import IssueRollCutGroups from './IssueRollCutGroups.vue';
import type { HistoricalDeliveryEvidence } from '../historicalDelivery.js';
import type {
    IssueValues,
    IssueField,
    IssueMode,
    IssueResource,
    IssueDetail,
    IssueSupplyChanges,
    IssueHeaderSelect,
} from '../issue.js';

const props = defineProps<{
    historicalDelivery?: HistoricalDeliveryEvidence;
    title: string;
    showSku: boolean;
    values: IssueValues;
    errors: Partial<Record<IssueField, string>>;
    message: string;
    isSubmitting: boolean;
    isConflicted: boolean;
    canEditHeader: boolean;
    canEditDetails: boolean;
    canReturnDetails: boolean;
    mode: IssueMode;
    resource: IssueResource;
    selects: IssueHeaderSelect[];
    canChooseRequesterType: boolean;
    canCreateClient: boolean;
    canReadCosts: boolean;
    canSupplyOnCreate: boolean;
    willSupplyOnCreate: boolean;
    supplyImmediately: boolean;
}>();
const emit = defineEmits<{
    update: [field: IssueField, value: string | IssueDetail[]];
    blur: [field: IssueField];
    search: [kind: IssueHeaderSelect['kind'], value: string];
    more: [kind: IssueHeaderSelect['kind']];
    retry: [kind: IssueHeaderSelect['kind']];
    remove: [id: string];
    supply: [id: string, changes: IssueSupplyChanges];
    return: [detail: IssueDetail];
    'update:supplyImmediately': [value: boolean];
    submit: [];
    close: [];
    reload: [];
    createClient: [search: string];
    createExternal: [search: string];
}>();
const requesterTypes = [
    { title: 'Persona del área', value: 'internal' },
    { title: 'Proveedor externo', value: 'external' },
];

const isRequester = (select: IssueHeaderSelect) =>
    select.field === 'requesterId' || select.field === 'externalIssueProviderId';

const stripsToSupply = computed(() => {
    if (props.willSupplyOnCreate)
        return props.values.details.filter((row) => row.rollGroup != null);

    if (props.mode === 'supply')
        return props.values.details.filter(
            (row) =>
                row.rollGroup != null &&
                row.isSupplied &&
                !row.isOriginallySupplied &&
                !row.isCanceled,
        );

    return [];
});
</script>

<template>
    <RecordEditorDialog
        :title="title"
        eyebrow="SALIDAS"
        :message="message"
        :is-submitting="isSubmitting"
        :is-conflicted="isConflicted"
        :show-submit="mode !== 'view' && mode !== 'return'"
        :submit-label="
            mode === 'create' || mode === 'append'
                ? 'Guardar'
                : mode === 'supply'
                  ? 'Surtir'
                  : 'Actualizar'
        "
        :max-width="1280"
        close-label="Regresar"
        @submit="emit('submit')"
        @close="emit('close')"
        @reload="emit('reload')"
    >
        <slot name="draft-feedback" />
        <slot name="registration-option" />
        <VAlert
            v-if="historicalDelivery"
            type="info"
            variant="tonal"
            class="mb-4"
        >
            <strong>Regularizada por entrega histórica</strong>
            <p class="mt-2">Recibo {{ historicalDelivery.id }}.</p>
            <p>
                <strong>Motivo</strong>
                {{ historicalDelivery.reason }}
            </p>
            <p>
                <strong>Registró</strong>
                {{ historicalDelivery.user?.name ?? 'Usuario no disponible' }}
            </p>
            <p>
                <strong>Fecha de corte</strong>
                {{
                    new Date(historicalDelivery.cutoffDate).toLocaleString('es-MX', {
                        timeZone: 'America/Mexico_City',
                    })
                }}
            </p>
            <p>
                <strong>Fecha de regularización</strong>
                {{
                    new Date(historicalDelivery.createdAt).toLocaleString('es-MX', {
                        timeZone: 'America/Mexico_City',
                    })
                }}
            </p>
            <p class="mt-2">
                El monto entregado queda sin verificar. Registra una devolución sólo cuando el
                material entre físicamente a Almacén.
            </p>
        </VAlert>
        <slot name="document-actions" />
        <h3>Datos de la salida</h3>
        <VRow>
            <template
                v-for="select in selects"
                :key="isRequester(select) ? 'requester' : select.field"
            >
                <VCol
                    v-if="canChooseRequesterType && isRequester(select)"
                    cols="12"
                    md="6"
                >
                    <VSelect
                        label="Tipo de solicitante"
                        :items="requesterTypes"
                        :model-value="values.requesterType"
                        :disabled="isSubmitting"
                        @update:model-value="emit('update', 'requesterType', $event)"
                    />
                </VCol>
                <VCol
                    cols="12"
                    md="6"
                >
                    <RemoteSelect
                        :key="select.field"
                        :label="select.label"
                        :model-value="values[select.field]"
                        :state="select.state"
                        :error="errors[select.field]"
                        :initial-option="select.initialOption"
                        :is-disabled="!canEditHeader || isSubmitting || select.isDisabled"
                        :hint="select.hint"
                        :create-name-key="
                            select.field === 'clientId' ? normalizeClientName : undefined
                        "
                        :allow-create-without-search="select.field === 'externalIssueProviderId'"
                        :create-label="
                            select.field === 'clientId' && canCreateClient
                                ? 'Registrar cliente'
                                : select.createLabel
                        "
                        @create="
                            select.field === 'clientId'
                                ? emit('createClient', $event)
                                : select.field === 'externalIssueProviderId' &&
                                  emit('createExternal', $event)
                        "
                        @update:model-value="emit('update', select.field, $event)"
                        @blur="emit('blur', select.field)"
                        @search="emit('search', select.kind, $event)"
                        @more="emit('more', select.kind)"
                        @retry="emit('retry', select.kind)"
                    />
                </VCol>
            </template>
            <VCol
                cols="12"
                md="6"
            >
                <WrappingTextField
                    label="Número de proyecto"
                    :maxlength="FORM_FIELD_LIMITS.PROJECT_NUMBER"
                    :model-value="values.projectNumber"
                    :error-messages="errors.projectNumber"
                    :disabled="!canEditHeader || isSubmitting"
                    @update:model-value="emit('update', 'projectNumber', $event ?? '')"
                    @blur="emit('blur', 'projectNumber')"
                />
            </VCol>
            <VCol
                cols="12"
                md="6"
            >
                <DateField
                    label="Fecha y hora de solicitud:"
                    type="datetime-local"
                    hint="Hora de Ciudad de México."
                    persistent-hint
                    :model-value="values.requestDate"
                    :error-messages="errors.requestDate"
                    :disabled="!canEditHeader || isSubmitting"
                    @update:model-value="emit('update', 'requestDate', $event ?? '')"
                    @blur="emit('blur', 'requestDate')"
                />
            </VCol>
            <VCol cols="12">
                <VTextarea
                    label="Observaciones"
                    rows="4"
                    :maxlength="FORM_FIELD_LIMITS.OBSERVATIONS"
                    :model-value="values.observations"
                    :error-messages="errors.observations"
                    :disabled="!canEditHeader || isSubmitting"
                    @update:model-value="emit('update', 'observations', $event ?? '')"
                    @blur="emit('blur', 'observations')"
                />
            </VCol>
        </VRow>
        <h3>{{ mode === 'append' ? 'Detalles nuevos' : 'Detalles de la salida' }}</h3>
        <VCheckbox
            v-if="canSupplyOnCreate"
            label="Surtir al guardar"
            hint="Entrega toda la cantidad solicitada y descuenta las existencias al guardar."
            persistent-hint
            :model-value="supplyImmediately"
            :disabled="isSubmitting"
            @update:model-value="emit('update:supplyImmediately', $event === true)"
        />
        <VAlert
            v-if="errors.details"
            data-field-error
            tabindex="-1"
            type="error"
            variant="tonal"
            role="alert"
        >
            {{ errors.details }}
        </VAlert>
        <IssueDetailsTable
            :show-sku="showSku"
            :rows="values.details"
            :mode="mode"
            :capture-initial-project="willSupplyOnCreate"
            :resource="resource"
            :can-read-costs="canReadCosts"
            :is-historical="!!historicalDelivery"
            :can-return-details="canReturnDetails"
            :is-disabled="isSubmitting"
            @remove="emit('remove', $event)"
            @supply="(id, changes) => emit('supply', id, changes)"
            @return="emit('return', $event)"
        >
            <template
                v-if="canEditDetails"
                #entry="{ columns }"
            >
                <slot
                    name="entry"
                    :columns="columns"
                />
            </template>
        </IssueDetailsTable>
        <IssueRollCutGroups
            :rows="stripsToSupply"
            :is-disabled="isSubmitting"
            @assign="(id, rollGroup) => emit('supply', id, { rollGroup })"
        />
    </RecordEditorDialog>
</template>
