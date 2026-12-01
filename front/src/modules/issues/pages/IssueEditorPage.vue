<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { VTextField } from 'vuetify/components/VTextField';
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
import EditorDialog from '../../../shared/components/EditorDialog.vue';
import { issueExternalDirectoryService } from '../services/issueExternalDirectoryService.js';
import type { LookupCreation, LookupItem } from '../../../shared/lookup.js';
import IssueEditor from '../components/IssueEditor.vue';
import IssueLineEntryPage from './IssueLineEntryPage.vue';
import IssueReturnPage from './IssueReturnPage.vue';

const props = defineProps<{
    resource: IssueResource;
    target: IssueTarget;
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
type ExternalField = 'externalIssueProviderId' | 'requesterId';
const externalEntry = ref<ExternalField>();
const externalName = ref('');
const externalError = ref('');
const savingExternal = ref(false);
const newProvider = shallowRef<LookupItem>();
const newContact = shallowRef<LookupItem>();

const editExternal = (field: ExternalField, search: string) => {
    if (!props.canChangeDepartment || !editor.canEditHeader) return;

    externalEntry.value = field;
    externalName.value = search;
    externalError.value = '';
};

const saveExternal = async () => {
    const field = externalEntry.value;
    if (!field || savingExternal.value || !externalName.value.trim()) return;

    const providerId = field === 'requesterId' ? editor.values.externalIssueProviderId : undefined;
    if (field === 'requesterId' && !providerId) return;

    savingExternal.value = true;

    try {
        const entry = await issueExternalDirectoryService.create(
            externalName.value.trim(),
            providerId,
        );
        if (field === 'externalIssueProviderId') newProvider.value = entry;
        else newContact.value = entry;

        editor.update(field, entry.id);
        externalEntry.value = undefined;
    } catch (error) {
        externalError.value =
            error instanceof Error ? error.message : 'No se pudo guardar el registro.';
    } finally {
        savingExternal.value = false;
    }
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
        label: editor.values.externalIssueProviderId ? 'Área responsable' : 'Área',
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
    ...(props.canChangeDepartment || props.target.document?.externalIssueProviderId
        ? [
              {
                  field: 'externalIssueProviderId' as const,
                  kind: 'externalProviders' as const,
                  label: 'Proveedor externo',
                  state: headerSelection.externalProviders.state.value,
                  initialOption:
                      newProvider.value?.id === editor.values.externalIssueProviderId
                          ? newProvider.value
                          : headerSelection.initialOptions.value.externalIssueProviderId,
                  isDisabled: !props.canChangeDepartment,
                  hint: '',
                  ...(props.canChangeDepartment &&
                      editor.canEditHeader && { createLabel: 'Registrar proveedor externo' }),
              },
          ]
        : []),
    {
        field: 'requesterId',
        kind: 'requesters',
        label: 'Solicitante',
        state: headerSelection.requesters.state.value,
        initialOption:
            newContact.value?.id === editor.values.requesterId
                ? newContact.value
                : headerSelection.initialOptions.value.requesterId,
        isDisabled: editor.values.externalIssueProviderId
            ? !props.canChangeDepartment
            : !headerSelection.canReadPersons.value || !editor.values.departmentId,
        hint:
            !editor.values.externalIssueProviderId && !editor.values.departmentId
                ? 'Seleccione un área antes de buscar solicitante.'
                : '',
        ...(editor.values.externalIssueProviderId &&
            props.canChangeDepartment &&
            editor.canEditHeader && { createLabel: 'Registrar contacto' }),
    },
]);
const issueDocument = props.target.document;
const mode = props.target.mode;
const entityLabel = props.resource === 'wastes' ? 'salida de merma' : 'salida';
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
        (!issueDocument.externalIssueProviderId || props.canChangeDepartment),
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
        :can-create-client="canCreateClient"
        :can-read-costs="has(PERMISSIONS.INVENTORY_COSTS_READ)"
        :can-supply-on-create="editor.canSupplyOnCreate.value"
        :will-supply-on-create="editor.willSupplyOnCreate.value"
        :supply-immediately="editor.supplyImmediately.value"
        @update:supply-immediately="editor.supplyImmediately.value = $event"
        @create-client="
            emit('createClient', { search: $event, onCreated: headerSelection.selectCreatedClient })
        "
        @update="editor.update"
        @create-external="editExternal"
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
                :resource="resource"
                :is-disabled="editor.isSubmitting.value"
                :can-read="canReadItems"
                :only-in-stock="editor.canEditDetails"
                :is-warehouse="session.user.value?.organization?.isWarehouse === true"
                @add="editor.addDetail"
            />
        </template>
    </IssueEditor>
    <EditorDialog
        v-if="externalEntry"
        :title="
            externalEntry === 'externalIssueProviderId'
                ? 'Registrar proveedor externo'
                : 'Registrar contacto'
        "
        :max-width="500"
        :message="externalError"
        :is-submitting="savingExternal"
        :is-submit-disabled="!externalName.trim()"
        @close="externalEntry = undefined"
        @submit="saveExternal"
    >
        <VTextField
            v-model="externalName"
            label="Nombre"
            :maxlength="externalEntry === 'externalIssueProviderId' ? 120 : 255"
            :disabled="savingExternal"
        />
    </EditorDialog>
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
