<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { ARTICLE_IMPORT_RESOURCE } from '@nexus/inventory-imports';
import { VBtn } from 'vuetify/components/VBtn';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { useListEditor } from '../../../shared/composables/useListEditor.js';
import { useListSearch } from '../../../shared/composables/useListSearch.js';
import RecordListPanel from '../../../shared/components/RecordListPanel.vue';
import CatalogTable from '../components/CatalogTable.vue';
import ArticleCatalogFilters from '../components/ArticleCatalogFilters.vue';
import CatalogEditorPage from './CatalogEditorPage.vue';
import MaterialMergeDialog from './MaterialMergeDialog.vue';
import { catalogDefinition, EMPTY_ARTICLE_FILTERS } from '../catalog.js';
import { useCatalogList } from '../composables/useCatalogList.js';
import { catalogService } from '../services/catalogService.js';
import { confirmAction, showSuccess } from '../../../shared/ui/feedback.js';
import { ApiError } from '../../../shared/http/apiError.js';
import type { ArticleFilters, CatalogEntry, CatalogName, CatalogTarget } from '../catalog.js';

const props = defineProps<{ catalog: CatalogName }>();
const { session, has, onDenied } = usePageAccess();
const InventoryImportPage = defineAsyncComponent(
    () => import('../../warehouse/pages/InventoryImportPage.vue'),
);
const BarcodeDirectoryDialog = defineAsyncComponent(() => import('./BarcodeDirectoryDialog.vue'));
const isBarcodeDirectoryOpen = ref(false);
const isImportOpen = ref(false);
const canManage = computed(
    () =>
        has(PERMISSIONS.CATALOGS_MANAGE) ||
        has(
            props.catalog === 'materials'
                ? PERMISSIONS.MATERIAL_CATALOGS_MANAGE
                : PERMISSIONS.CATALOGS_MANAGE,
        ),
);
const definition = catalogDefinition(props.catalog);
const list = useCatalogList(props.catalog, onDenied);
const { query, rows, total, isLoading, error } = list;
const isArticleCatalog = props.catalog === 'materials';
const canReadCodes = computed(() => isArticleCatalog && has(PERMISSIONS.MATERIAL_CATALOGS_MANAGE));
const canMerge = computed(() => isArticleCatalog && has(PERMISSIONS.MATERIALS_MERGE));
const isMergeOpen = ref(false);
const filters = ref<ArticleFilters>({ ...EMPTY_ARTICLE_FILTERS });
const { search, applySearch, clearSearch } = useListSearch(list, () =>
    isArticleCatalog ? filters.value : {},
);

const clearFilters = () => {
    filters.value = { ...EMPTY_ARTICLE_FILTERS };
    clearSearch(isArticleCatalog ? filters.value : {});
};

const { editor, openEditor, closeEditor, reloadEditor, onSaved } = useListEditor<CatalogTarget>({
    canOpen: () => canManage.value,
    reload: list.load,
    savedMessage:
        props.catalog === 'materials'
            ? 'El artículo se guardó correctamente.'
            : 'El catálogo se guardó correctamente.',
});

const removal = new AbortController();
const isRemoving = ref(false);

const removeArticle = async (entry: CatalogEntry) => {
    if (
        !canManage.value ||
        props.catalog !== 'materials' ||
        entry.hasSuppliers !== false ||
        entry.hasHistory ||
        isRemoving.value ||
        removal.signal.aborted
    )
        return;

    isRemoving.value = true;

    try {
        const confirmed = await confirmAction({
            title: `Eliminar artículo: ${entry.name}`,
            description:
                'El artículo se eliminará si no tiene proveedores vinculados ni historial de inventario.',
            signal: removal.signal,
            submit: async () => {
                try {
                    await catalogService.removeArticle(entry.id, removal.signal);
                } catch (cause) {
                    if (cause instanceof ApiError && [401, 403].includes(cause.status))
                        onDenied(cause.status);

                    throw cause;
                }
            },
        });
        if (confirmed) await list.load();
    } finally {
        isRemoving.value = false;
    }
};

const merged = (message: string) => {
    isMergeOpen.value = false;
    void list.load();
    void showSuccess(message);
};

onBeforeUnmount(() => removal.abort());

onMounted(() => {
    document.title = `Nexus | ${definition.label}`;
});
</script>

<template>
    <RecordListPanel
        v-model:search="search"
        :title="definition.label"
        :title-id="`catalog-${catalog}-title`"
        :total="total"
        :is-loading="isLoading"
        :error="error"
        :loading-label="catalog === 'materials' ? 'Cargando artículos…' : 'Cargando catálogo…'"
        :has-active-filters="isArticleCatalog && Object.values(filters).some(Boolean)"
        @search="applySearch"
        @clear="clearFilters"
        @refresh="list.load"
    >
        <template
            v-if="isArticleCatalog"
            #filters
        >
            <ArticleCatalogFilters v-model="filters" />
        </template>
        <template #actions>
            <VBtn
                v-if="canReadCodes"
                variant="outlined"
                @click="isBarcodeDirectoryOpen = true"
            >
                Libro de códigos
            </VBtn>
            <VBtn
                v-if="canMerge"
                variant="outlined"
                @click="isMergeOpen = true"
            >
                Unificar artículos
            </VBtn>
            <VBtn
                v-if="isArticleCatalog && canManage"
                variant="outlined"
                @click="isImportOpen = true"
            >
                Importar Excel
            </VBtn>
            <VBtn
                v-if="canManage"
                color="primary"
                variant="flat"
                prepend-icon="$plus"
                @click="openEditor({ action: 'create' })"
            >
                {{ definition.createButtonLabel }}
            </VBtn>
        </template>
        <CatalogTable
            :rows="rows"
            :total="total"
            :query="query"
            :is-loading="isLoading"
            :has-symbol="definition.fields.includes('symbol')"
            :is-material="isArticleCatalog"
            @query="list.applyQuery"
            @edit="openEditor({ action: 'edit', row: $event })"
            @remove="removeArticle"
        />
    </RecordListPanel>
    <BarcodeDirectoryDialog
        v-if="isBarcodeDirectoryOpen && canReadCodes"
        :initial-type="filters.type"
        :initial-search="query.search"
        @close="isBarcodeDirectoryOpen = false"
    />
    <MaterialMergeDialog
        v-if="canMerge && isMergeOpen"
        @close="isMergeOpen = false"
        @merged="merged"
    />
    <InventoryImportPage
        v-if="isImportOpen && session.user.value"
        :resource="ARTICLE_IMPORT_RESOURCE"
        :user-id="session.user.value.id"
        :can-read-suppliers="false"
        :can-edit-data="canManage"
        :can-adjust="false"
        initial-supplier-id=""
        :initial-search="query.search"
        @close="isImportOpen = false"
        @saved="list.load()"
        @unauthorized="onDenied(401)"
    />
    <CatalogEditorPage
        v-if="editor"
        :catalog="catalog"
        :target="editor"
        :can-edit-sku="canReadCodes"
        @saved="onSaved"
        @close="closeEditor"
        @reload="reloadEditor"
        @denied="onDenied"
    />
</template>
