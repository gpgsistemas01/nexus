<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { VBtn } from 'vuetify/components/VBtn';
import { VAlert } from 'vuetify/components/VAlert';
import RecordListPanel from '../../../shared/components/RecordListPanel.vue';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { useListEditor } from '../../../shared/composables/useListEditor.js';
import { useListSearch } from '../../../shared/composables/useListSearch.js';
import { usePagedList } from '../../../shared/composables/usePagedList.js';
import { useReportScope } from '../../../shared/composables/useReportScope.js';
import ReportScopeDialog from '../../../shared/components/ReportScopeDialog.vue';
import { initialRecordQuery } from '../../../shared/list.js';
import type { RecordQuery } from '../../../shared/list.js';
import { DIRECTORY_CONFIG } from '../directory.js';
import type { DirectoryResource, DirectoryTarget, DirectoryEntry } from '../directory.js';
import { directoryService } from '../services/directoryService.js';
import DirectoryTable from '../components/DirectoryTable.vue';
import DirectoryEditorPage from './DirectoryEditorPage.vue';
import ClientMergeDialog from './ClientMergeDialog.vue';
import { showSuccess } from '../../../shared/ui/feedback.js';

const props = defineProps<{ resource: DirectoryResource }>();
const config = DIRECTORY_CONFIG[props.resource];
const { has, onDenied, onError } = usePageAccess();

const canRead = computed(() => has(config.read));
const canCreate = computed(() => has(config.create));
const canEdit = computed(() => has(config.update));
const canExport = computed(() => has(config.report));
const canMerge = computed(() => props.resource === 'clients' && has(PERMISSIONS.CLIENTS_MERGE));
const isMergeOpen = ref(false);

const list = usePagedList<RecordQuery, DirectoryEntry>({
    initialQuery: initialRecordQuery(),
    canLoad: () => canRead.value,
    request: (query, signal) => directoryService.list(props.resource, query, signal),
    errorMessage: 'No se pudo cargar el directorio.',
    onError,
});
const { rows, query, total, isLoading, error } = list;
const report = useReportScope({
    kind: 'filtered',
    canExport: () => canExport.value,
    filename: `reporte_${props.resource === 'clients' ? 'clientes' : 'proveedores'}`,
    request: (_, signal) => directoryService.export(props.resource, { ...query }, signal),
    onDenied,
});
const { isExporting, exportError, isReportOpen, reportValues } = report;

const { editor, openEditor, closeEditor, reloadEditor, onSaved } = useListEditor<DirectoryTarget>({
    canOpen: (target) => (target.action === 'create' ? canCreate.value : canEdit.value),
    reload: list.load,
    savedMessage: 'El registro se guardó correctamente.',
});
const { search, applySearch, clearSearch } = useListSearch(list);

const merged = (message: string) => {
    isMergeOpen.value = false;
    void list.load();
    void showSuccess(message);
};

onMounted(() => {
    document.title = `Nexus | ${config.title}`;
});
</script>

<template>
    <RecordListPanel
        v-model:search="search"
        :title="config.title"
        :title-id="`directory-${resource}-title`"
        :total="total"
        :is-loading="isLoading"
        :error="error"
        :show-count="canRead"
        @search="applySearch"
        @clear="clearSearch"
        @refresh="list.load"
    >
        <template #actions>
            <VBtn
                v-if="canMerge"
                variant="outlined"
                @click="isMergeOpen = true"
            >
                Revisar duplicados
            </VBtn>
            <VBtn
                v-if="canExport"
                variant="outlined"
                :loading="isExporting"
                @click="report.openReport()"
            >
                Exportar Excel
            </VBtn>
            <VBtn
                v-if="canCreate"
                color="primary"
                prepend-icon="$plus"
                @click="openEditor({ action: 'create' })"
            >
                {{ config.createLabel }}
            </VBtn>
        </template>
        <DirectoryTable
            v-if="canRead"
            :resource="resource"
            :rows="rows"
            :query="query"
            :total="total"
            :is-loading="isLoading"
            :can-edit="canEdit"
            :can-see-state="resource === 'clients' || has(PERMISSIONS.CATALOGS_MANAGE)"
            @query="list.applyQuery"
            @edit="openEditor({ action: 'edit', row: $event })"
        />
        <VAlert
            v-else
            type="info"
        >
            Tu cuenta no tiene permiso para consultar este listado.
        </VAlert>
    </RecordListPanel>
    <ClientMergeDialog
        v-if="canMerge && isMergeOpen"
        @close="isMergeOpen = false"
        @merged="merged"
    />
    <ReportScopeDialog
        v-if="isReportOpen"
        kind="filtered"
        :values="reportValues"
        :is-submitting="isExporting"
        :error="exportError"
        @submit="report.exportReport"
        @close="isReportOpen = false"
    />
    <DirectoryEditorPage
        v-if="editor"
        :resource="resource"
        :target="editor"
        @saved="onSaved"
        @close="closeEditor"
        @reload="reloadEditor"
        @denied="onDenied"
    />
</template>
