<script setup lang="ts">
import { onMounted } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { PERMISSIONS } from '@nexus/permissions';
import type { DataTableHeader } from 'vuetify';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RecordListPanel from '../../../shared/components/RecordListPanel.vue';
import ServerTable from '../../../shared/components/ServerTable.vue';
import StateBadge from '../../../shared/components/StateBadge.vue';
import TableAction from '../../../shared/components/TableAction.vue';
import { useListEditor } from '../../../shared/composables/useListEditor.js';
import { useListSearch } from '../../../shared/composables/useListSearch.js';
import { usePagedList } from '../../../shared/composables/usePagedList.js';
import { useTableQuery } from '../../../shared/composables/useTableQuery.js';
import { initialRecordQuery } from '../../../shared/list.js';
import type { RecordQuery } from '../../../shared/list.js';
import { issueExternalDirectoryService } from '../services/issueExternalDirectoryService.js';
import type { ExternalIssueProvider } from '../services/issueExternalDirectoryService.js';
import ExternalIssueProviderEditorPage from './ExternalIssueProviderEditorPage.vue';

const { has, onError } = usePageAccess();

const canManage = () => has(PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE);

const list = usePagedList<RecordQuery, ExternalIssueProvider>({
    initialQuery: initialRecordQuery(),
    canLoad: canManage,
    request: issueExternalDirectoryService.listDirectory,
    errorMessage: 'No se pudo cargar el catálogo de proveedores externos.',
    onError,
});
const { rows, query, total, isLoading, error } = list;
const { search, applySearch, clearSearch } = useListSearch(list);
const { changesFromOptions } = useTableQuery(
    () => query,
    () => ({ name: 0 }),
);
const { editor, openEditor, closeEditor, reloadEditor, onSaved } = useListEditor<{
    provider?: ExternalIssueProvider;
}>({ canOpen: canManage, reload: list.load, savedMessage: 'Se guardó el proveedor externo.' });
const headers: DataTableHeader<ExternalIssueProvider>[] = [
    { title: 'Proveedor externo', key: 'name', sortable: false },
    { title: 'Área', key: 'departmentName', sortable: false },
    { title: 'Activo', key: 'isActive', sortable: false },
    { title: 'Acciones', key: 'actions', sortable: false },
];
onMounted(() => {
    document.title = 'Nexus | Proveedores externos';
});
</script>

<template>
    <RecordListPanel
        v-model:search="search"
        title="Proveedores externos"
        title-id="external-issue-providers-title"
        :total="total"
        :is-loading="isLoading"
        :error="error"
        @search="applySearch"
        @clear="clearSearch"
        @refresh="list.load"
    >
        <template #actions>
            <VBtn
                color="primary"
                prepend-icon="$plus"
                @click="openEditor({})"
            >
                Nuevo proveedor externo
            </VBtn>
        </template>
        <ServerTable
            :headers="headers"
            :rows="rows"
            :total="total"
            :page="query.page"
            :page-size="query.length"
            :is-loading="isLoading"
            @options="list.applyQuery(changesFromOptions($event))"
        >
            <template #[`item.isActive`]="{ item }">
                <StateBadge :is-active="item.isActive" />
            </template>
            <template #[`item.actions`]="{ item }">
                <TableAction
                    icon="$edit"
                    label="Editar proveedor externo"
                    @click="openEditor({ provider: item })"
                />
            </template>
        </ServerTable>
    </RecordListPanel>
    <ExternalIssueProviderEditorPage
        v-if="editor"
        :provider="editor.provider"
        @saved="onSaved"
        @close="closeEditor"
        @reload="reloadEditor"
    />
</template>
