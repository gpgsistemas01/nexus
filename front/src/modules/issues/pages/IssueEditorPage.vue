<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { VAlert } from 'vuetify/components/VAlert';
import { VBtn } from 'vuetify/components/VBtn';
import { PERMISSIONS } from '@nexus/permissions';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { useIssueEditor } from '../composables/useIssueEditor.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import {
    canEditIssue,
    canSupplyIssue,
    canReturnIssue,
    canReturnIssueDetail,
} from '../issueRules.js';
import type { IssueResource, IssueTarget, IssueHeaderSelect, IssueDetail } from '../issue.js';
import type { MutationConfirmation } from '../../../shared/http/recordContract.js';
import type { ExternalIssueProvider } from '../services/issueExternalDirectoryService.js';
import ExternalIssueProviderEditorPage from './ExternalIssueProviderEditorPage.vue';
import type { LookupCreation, LookupItem } from '../../../shared/lookup.js';
import IssueEditor from '../components/IssueEditor.vue';
import ManualAdjustmentAction from '../../warehouse/pages/ManualAdjustmentAction.vue';
import IssueLineEntryPage from './IssueLineEntryPage.vue';
import IssueReturnPage from './IssueReturnPage.vue';

import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';

const props = defineProps<{
    resource: IssueResource;
    target: IssueTarget;
    draft?: DocumentDraft;
    canChangeDepartment: boolean;
}>();
const emit = defineEmits<{
    saved: [result: MutationConfirmation];
    detailSaved: [result: MutationConfirmation];
    close: [];
    reload: [];
    changeMode: [mode: 'edit' | 'append' | 'supply'];
    createClient: [request: LookupCreation];
}>();
const { has, onDenied, session } = usePageAccess();
const editor = useIssueEditor({
    ...props,
    has,
    onSaved: (result) => emit('saved', result),
    onDenied,
});
const returnDetail = shallowRef<IssueDetail>();
const { headerSelection } = editor;
const canUseExternal = computed(() => has(PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE));
const usesExternalProvider = computed(() => editor.values.requesterType === 'external');
const externalCreation = shallowRef<{ initialName: string; department: LookupItem }>();

const openExternalCreation = (initialName: string) => {
    const department = headerSelection.initialOptions.value.departmentId;
    if (
        !canUseExternal.value ||
        !usesExternalProvider.value ||
        !editor.canEditHeader ||
        !department
    )
        return;

    externalCreation.value = { initialName, department };
};

const selectCreatedExternal = (provider: ExternalIssueProvider) => {
    externalCreation.value = undefined;
    if (!usesExternalProvider.value || provider.department?.id !== editor.values.departmentId)
        return;

    headerSelection.selectedExternalProvider.value = {
        id: provider.id,
        title: provider.name,
        data: {},
    };
    editor.update('externalIssueProviderId', provider.id);
};

const canCreateClient = computed(
    () => editor.canEditHeader && has(PERMISSIONS.CLIENTS_CREATE) && has(PERMISSIONS.CLIENTS_READ),
);
const selects = computed<IssueHeaderSelect[]>(() => [
    {
        field: 'clientId',
        kind: 'clients',
        label: 'Cliente',
        state: headerSelection.clients.state.value,
        initialOption: headerSelection.initialOptions.value.clientId,
        isDisabled: !headerSelection.canReadClients.value,
        hint: !headerSelection.canReadClients.value ? 'Sin permiso para consultar clientes.' : '',
    },
    {
        field: 'advisorId',
        kind: 'advisors',
        label: 'Asesor',
        state: headerSelection.advisors.state.value,
        initialOption: headerSelection.initialOptions.value.advisorId,
        isDisabled: !headerSelection.canReadPersons.value || !editor.values.clientId,
        hint: !editor.values.clientId ? 'Seleccione un cliente antes de buscar asesor.' : '',
    },
    {
        field: 'departmentId',
        kind: 'departments',
        label: 'Área',
        state: headerSelection.departments.state.value,
        initialOption: headerSelection.initialOptions.value.departmentId,
        isDisabled:
            !headerSelection.canReadDepartments.value || headerSelection.isDepartmentLocked.value,
        hint: !headerSelection.canReadDepartments.value
            ? 'Sin permiso para consultar áreas.'
            : headerSelection.isDepartmentLocked.value
              ? 'El área de la salida está asignada.'
              : '',
    },
    usesExternalProvider.value
        ? {
              field: 'externalIssueProviderId',
              kind: 'externalProviders',
              label: 'Proveedor externo',
              state: headerSelection.externalProviders.state.value,
              initialOption: headerSelection.initialOptions.value.externalIssueProviderId,
              isDisabled: !canUseExternal.value || !editor.values.departmentId,
              hint:
                  !editor.canEditHeader && props.target.document?.historicalExternalContactName
                      ? `Contacto histórico: ${props.target.document.historicalExternalContactName}`
                      : editor.values.departmentId
                        ? 'El proveedor figura como solicitante.'
                        : 'Seleccione el área antes de elegir un proveedor externo.',
              ...(canUseExternal.value &&
                  editor.canEditHeader && {
                      createLabel: 'Registrar proveedor externo',
                  }),
          }
        : {
              field: 'requesterId',
              kind: 'requesters',
              label: 'Solicitante',
              state: headerSelection.requesters.state.value,
              initialOption: headerSelection.initialOptions.value.requesterId,
              isDisabled: !headerSelection.canReadPersons.value || !editor.values.departmentId,
              hint: !editor.values.departmentId
                  ? 'Seleccione un área antes de buscar solicitante.'
                  : '',
          },
]);
const issueDocument = props.target.document;
const mode = props.target.mode;
const entityLabel = `salida de ${ISSUE_CONFIG[props.resource].label.toLowerCase()}`;
const editorActionLabels = {
    create: 'Registrar',
    edit: 'Editar',
    header: 'Editar encabezado de',
    append: 'Agregar detalles a',
    view: 'Consultar',
    supply: 'Surtir',
    return: 'Devolver',
};
const title = `${editorActionLabels[mode]} ${entityLabel}${issueDocument ? ` - Folio ${issueDocument.referenceNumber}` : ''}`;
const canEditDocument = computed(
    () =>
        issueDocument &&
        has(ISSUE_CONFIG[props.resource].managePermission) &&
        canEditIssue(issueDocument) &&
        (!issueDocument.externalIssueProviderId || canUseExternal.value),
);
const canSupplyDocument = computed(
    () =>
        issueDocument &&
        has(ISSUE_CONFIG[props.resource].supplyPermission) &&
        canSupplyIssue(issueDocument),
);
const canReadItems = computed(() =>
    has(props.resource === 'wastes' ? PERMISSIONS.WASTES_READ : PERMISSIONS.MATERIALS_READ),
);
const canReturnDetails = computed(
    () =>
        (mode === 'view' || mode === 'return') &&
        !!issueDocument &&
        canReturnIssue(issueDocument) &&
        issueDocument.details.some(canReturnIssueDetail) &&
        has(ISSUE_CONFIG[props.resource].supplyPermission),
);

const openReturnDialog = (line: IssueDetail) => {
    if (canReturnDetails.value && canReturnIssueDetail(line)) returnDetail.value = line;
};
</script>

<template>
    <IssueEditor
        :show-sku="has(PERMISSIONS.MATERIAL_CATALOGS_MANAGE)"
        :title="title"
        :historical-delivery="issueDocument?.historicalDelivery"
        :values="editor.values"
        :errors="editor.errors.value"
        :message="editor.message.value"
        :is-submitting="editor.isSubmitting.value"
        :is-conflicted="editor.isConflicted.value"
        :can-edit-header="editor.canEditHeader"
        :can-edit-details="editor.canEditDetails"
        :can-return-details="canReturnDetails"
        :mode="mode"
        :resource="resource"
        :selects="selects"
        :can-choose-requester-type="editor.canEditHeader && canUseExternal"
        :can-create-client="canCreateClient"
        :can-read-costs="has(PERMISSIONS.INVENTORY_COSTS_READ)"
        :can-supply-on-create="editor.canSupplyOnCreate.value"
        :will-supply-on-create="editor.willSupplyOnCreate.value"
        :supply-immediately="editor.supplyImmediately.value"
        @update:supply-immediately="
            editor.supplyImmediately.value = $event;
            draft?.markChanged();
        "
        @create-client="
            emit('createClient', { search: $event, onCreated: headerSelection.selectCreatedClient })
        "
        @update="editor.update"
        @create-external="openExternalCreation"
        @blur="editor.blur"
        @search="(kind, value) => headerSelection[kind].updateSearch(value)"
        @more="headerSelection[$event].loadMore()"
        @retry="headerSelection[$event].retry()"
        @remove="editor.removeDetail"
        @supply="editor.updateDetailSupply"
        @return="openReturnDialog"
        @submit="editor.submit"
        @close="emit('close')"
        @reload="emit('reload')"
    >
        <template #draft-feedback>
            <VAlert
                v-if="draft?.problem.value"
                type="warning"
                variant="tonal"
            >
                {{ draft.problem.value }}
            </VAlert>
        </template>
        <template
            v-if="mode === 'create'"
            #registration-option
        >
            <ManualAdjustmentAction
                :resource="resource"
                :is-disabled="editor.isSubmitting.value"
                @applied="emit('close')"
            />
        </template>
        <template #document-actions>
            <div
                v-if="mode === 'view' && issueDocument && (canEditDocument || canSupplyDocument)"
                class="issue-consult-actions"
            >
                <VBtn
                    v-if="canEditDocument"
                    type="button"
                    variant="outlined"
                    @click="emit('changeMode', 'edit')"
                >
                    Editar
                </VBtn>
                <VBtn
                    v-if="canSupplyDocument"
                    type="button"
                    color="primary"
                    variant="flat"
                    @click="emit('changeMode', 'supply')"
                >
                    Surtir salida
                </VBtn>
            </div>
        </template>
        <template #entry="{ columns }">
            <IssueLineEntryPage
                :columns="columns"
                :draft="draft"
                :resource="resource"
                :is-disabled="editor.isSubmitting.value"
                :can-read="canReadItems"
                :only-in-stock="resource !== 'materials' && editor.canEditDetails"
                :is-warehouse="session.user.value?.organization?.isWarehouse === true"
                @add="editor.addDetail"
            />
        </template>
    </IssueEditor>
    <ExternalIssueProviderEditorPage
        v-if="externalCreation"
        :fixed-department="externalCreation.department"
        :initial-name="externalCreation.initialName"
        @close="externalCreation = undefined"
        @saved="selectCreatedExternal"
    />
    <IssueReturnPage
        v-if="returnDetail && issueDocument"
        :key="returnDetail.id"
        :resource="resource"
        :document="issueDocument"
        :detail="returnDetail"
        @saved="
            returnDetail = undefined;
            emit('detailSaved', $event);
        "
        @close="returnDetail = undefined"
        @denied="onDenied"
    />
</template>

<style scoped>
.issue-consult-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid rgb(var(--v-theme-table-border));
    padding-bottom: 1rem;
    margin-bottom: 1rem;
}
</style>
