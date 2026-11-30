<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { VList, VListItem } from 'vuetify/components/VList';
import { VMenu } from 'vuetify/components/VMenu';
import { PERMISSIONS } from '@nexus/permissions';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { useIssueEditor } from '../composables/useIssueEditor.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import {
    canAppendIssueDetails,
    resolveIssueEditMode,
    canSupplyIssue,
    canReturnIssue,
    canReturnIssueDetail,
} from '../issueRules.js';
import type { IssueResource, IssueTarget, IssueHeaderSelect, IssueDetail } from '../issue.js';
import type { MutationConfirmation } from '../../../shared/http/recordContract.js';
import type { LookupCreation } from '../../../shared/lookup.js';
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
    {
        field: 'requesterId',
        kind: 'requesters',
        label: 'Solicitante',
        state: headerSelection.requesters.state.value,
        initialOption: headerSelection.initialOptions.value.requesterId,
        isDisabled: !headerSelection.canReadPersons.value || !editor.values.departmentId,
        hint: !editor.values.departmentId ? 'Seleccione un área antes de buscar solicitante.' : '',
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
const editMode = computed(() => (issueDocument ? resolveIssueEditMode(issueDocument) : 'view'));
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
        :auto-supply-on-create="editor.autoSupplyOnCreate.value"
        :can-choose-supply-on-create="editor.canChooseSupplyOnCreate.value"
        :supply-immediately="editor.supplyImmediately.value"
        @update:supply-immediately="editor.supplyImmediately.value = $event"
        @create-client="
            emit('createClient', { search: $event, onCreated: headerSelection.selectCreatedClient })
        "
        @update="editor.update"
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
        <template #actions>
            <template v-if="mode === 'view' && issueDocument">
                <VMenu v-if="has(ISSUE_CONFIG[resource].managePermission) && editMode !== 'view'">
                    <template #activator="{ props: menuProps }">
                        <VBtn
                            v-bind="menuProps"
                            variant="outlined"
                            append-icon="$dropdown"
                        >
                            Editar
                        </VBtn>
                    </template>
                    <VList
                        role="menu"
                        aria-label="Editar salida"
                        density="compact"
                    >
                        <VListItem
                            role="menuitem"
                            :title="editMode === 'header' ? 'Editar encabezado' : 'Editar salida'"
                            @click="emit('changeMode', 'edit')"
                        />
                        <VListItem
                            v-if="canAppendIssueDetails(issueDocument)"
                            role="menuitem"
                            title="Agregar detalles"
                            @click="emit('changeMode', 'append')"
                        />
                    </VList>
                </VMenu>
                <VBtn
                    v-if="
                        has(ISSUE_CONFIG[resource].supplyPermission) &&
                        canSupplyIssue(issueDocument)
                    "
                    color="primary"
                    variant="flat"
                    @click="emit('changeMode', 'supply')"
                >
                    Surtir salida
                </VBtn>
            </template>
        </template>
        <template #entry="{ columns }">
            <IssueLineEntryPage
                :columns="columns"
                :resource="resource"
                :is-disabled="editor.isSubmitting.value"
                :can-read="canReadItems"
                :only-in-stock="mode === 'create' || mode === 'append'"
                :is-warehouse="session.user.value?.organization?.isWarehouse === true"
                @add="editor.addDetail"
            />
        </template>
    </IssueEditor>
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
