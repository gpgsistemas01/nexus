<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import JsBarcode from 'jsbarcode';
import { VAutocomplete } from 'vuetify/components/VAutocomplete';
import { VBtn } from 'vuetify/components/VBtn';
import {
    VExpansionPanel,
    VExpansionPanels,
    VExpansionPanelText,
    VExpansionPanelTitle,
} from 'vuetify/components/VExpansionPanel';
import { VSelect } from 'vuetify/components/VSelect';
import { VTextField } from 'vuetify/components/VTextField';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import { useDocumentRead } from '../../../shared/composables/useDocumentRead.js';
import { ApiError } from '../../../shared/http/apiError.js';
import { numberText } from '../../../shared/utils/formatNumbers.js';
import { requestBarcodeDirectory, saveInventorySku } from '../services/barcodeDirectoryService.js';
import { groupBarcodeLabels } from '../barcodeLabelGroups.js';
import type { ArticleFilters, CatalogEntry } from '../catalog.js';

const props = defineProps<{
    initialType: ArticleFilters['type'];
    initialSearch: string;
    article?: Pick<CatalogEntry, 'id' | 'name'>;
    articleOnly?: boolean;
}>();
const emit = defineEmits<{ close: []; skuSaved: [id: string, sku: string] }>();
const { onDenied } = usePageAccess();

const scope = ref<'articles' | 'offers'>(props.article ? 'articles' : 'offers');
const type = ref(props.initialType);
const search = ref(props.initialSearch);
const supplier = ref('');
const sku = ref('');
const isEditingSku = computed(() => !!props.article);
const showSupplier = computed(() => scope.value === 'offers' && type.value !== 'CONSUMABLE');
const articleSearch = computed(() => search.value.trim());
const supplierSearch = computed(() => (showSupplier.value ? supplier.value.trim() : ''));
const skuSearch = computed(() => sku.value.trim());
const advancedSummary = computed(() =>
    [
        articleSearch.value && `Artículo «${articleSearch.value}»`,
        supplierSearch.value && `Proveedor «${supplierSearch.value}»`,
        skuSearch.value && `SKU «${skuSearch.value}»`,
    ]
        .filter(Boolean)
        .join(' · '),
);
const params = computed(() => {
    const query = new URLSearchParams({ scope: scope.value });
    if (props.article) query.set('articleId', props.article.id);

    if (type.value) query.set('type', type.value);

    if (articleSearch.value) query.set('search', articleSearch.value);

    if (supplierSearch.value) query.set('supplier', supplierSearch.value);

    if (skuSearch.value) query.set('sku', skuSearch.value);

    return query.toString();
});

const directory = useDocumentRead({
    request: requestBarcodeDirectory,
    errorMessage: 'No se pudieron consultar los códigos.',
    onError: (cause) => {
        if (cause instanceof ApiError && [401, 403].includes(cause.status)) onDenied(cause.status);
    },
});
const { document: rows, isReading, readError } = directory;
const editingId = ref('');
const editedSuffix = ref('');
const isSaving = ref(false);
const isBusy = computed(() => isReading.value || isSaving.value);
const saveError = ref('');
const skuOptions = computed(
    () =>
        rows.value?.map((row) => ({
            ...row,
            label: [row.sku, row.name, row.supplier].filter(Boolean).join(' · '),
        })) ?? [],
);
const editing = computed(() =>
    rows.value?.find((row) => row.id === (props.articleOnly ? props.article?.id : editingId.value)),
);
const title = computed(() => {
    if (props.articleOnly) return 'Editar SKU del artículo';

    return isEditingSku.value ? 'Códigos internos' : 'Libro de códigos';
});
const submitLabel = computed(() => {
    if (props.articleOnly && editing.value) return 'Guardar SKU';

    return isEditingSku.value ? 'Buscar códigos' : 'Imprimir o guardar PDF';
});
const skuPrefix = computed(() => (editing.value?.supplier === null ? 'NX-ART-' : 'NX-INV-'));
watch(editing, (row) => {
    editedSuffix.value =
        row && row.sku !== row.generatedSku ? row.sku.slice(skuPrefix.value.length) : '';
});
watch(
    params,
    () => {
        editingId.value = '';
        saveError.value = '';
        directory.close();
    },
    { flush: 'sync' },
);

const labels = computed(() =>
    rows.value?.map((row) => {
        const barcode: { encodings: { data: string }[] } = { encodings: [] };
        JsBarcode(barcode, row.sku, { format: 'CODE128' });
        const bits = barcode.encodings.map(({ data }) => data).join('');
        const path = Array.from(
            bits.matchAll(/1+/g),
            (bar) => `M${bar.index} 0h${bar[0].length}v44h-${bar[0].length}Z`,
        ).join('');
        return { ...row, path, width: bits.length + 20 };
    }),
);

const families = computed(() => groupBarcodeLabels(labels.value ?? []));

const formatDate = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' });
const generatedAt = ref('');

const saveSku = async () => {
    const row = editing.value;
    if (!row || isReading.value || isSaving.value) return;

    isSaving.value = true;
    saveError.value = '';

    try {
        const sku = await saveInventorySku(row.id, {
            scope: row.supplier === null ? 'articles' : 'offers',
            expectedSku: row.sku,
            suffix: editedSuffix.value,
        });

        if (props.articleOnly) {
            emit('skuSaved', row.id, sku);
            emit('close');
            return;
        }

        directory.close();
        await directory.load(params.value);
    } catch (cause) {
        if (cause instanceof ApiError && [401, 403].includes(cause.status)) onDenied(cause.status);

        saveError.value = cause instanceof Error ? cause.message : 'No se pudo guardar el SKU.';
    } finally {
        isSaving.value = false;
    }
};

const submit = async () => {
    if (isBusy.value) return;

    if (props.articleOnly && editing.value) {
        await saveSku();
        return;
    }

    saveError.value = '';
    directory.close();
    const result = await directory.load(params.value);
    if (isEditingSku.value || !result?.length) return;

    generatedAt.value = formatDate.format(new Date());
    await nextTick();
    if (rows.value === result) window.print();
};

onMounted(() => {
    if (props.articleOnly) void submit();
});
</script>

<template>
    <RecordEditorDialog
        :title="title"
        :context="article?.name"
        eyebrow="Artículos"
        :message="readError || saveError"
        :is-submitting="isBusy"
        :is-conflicted="false"
        :submit-label="submitLabel"
        @submit="submit"
        @close="emit('close')"
    >
        <VSelect
            v-if="!articleOnly"
            v-model="scope"
            label="Códigos para"
            :items="[
                { title: 'Salidas', value: 'offers' },
                { title: 'Compras', value: 'articles' },
            ]"
            density="compact"
            :disabled="isBusy"
            hide-details
        />
        <VSelect
            v-if="!isEditingSku"
            v-model="type"
            label="Tipo de artículo"
            :items="[
                { title: 'Todos', value: '' },
                { title: 'Materiales', value: 'MATERIAL' },
                { title: 'Consumibles', value: 'CONSUMABLE' },
            ]"
            density="compact"
            :disabled="isBusy"
            hide-details
        />
        <VExpansionPanels
            v-if="!articleOnly"
            variant="accordion"
        >
            <VExpansionPanel :disabled="isBusy">
                <VExpansionPanelTitle>
                    <template #default="{ expanded }">
                        <span class="barcode-advanced-title">
                            Opciones avanzadas
                            <small v-if="!expanded && advancedSummary">{{ advancedSummary }}</small>
                        </span>
                    </template>
                </VExpansionPanelTitle>
                <VExpansionPanelText>
                    <div class="barcode-advanced-fields">
                        <VTextField
                            v-if="!isEditingSku"
                            v-model="search"
                            label="Artículo"
                            maxlength="200"
                            density="compact"
                            :disabled="isBusy"
                            hide-details
                        />
                        <VTextField
                            v-if="showSupplier"
                            v-model="supplier"
                            label="Proveedor"
                            maxlength="100"
                            density="compact"
                            :disabled="isBusy"
                            hint="Filtra las etiquetas de materiales."
                            persistent-hint
                        />
                        <VTextField
                            v-model="sku"
                            label="SKU"
                            maxlength="32"
                            density="compact"
                            :disabled="isBusy"
                            hint="Escribe el código completo o su inicio."
                            persistent-hint
                        />
                    </div>
                </VExpansionPanelText>
            </VExpansionPanel>
        </VExpansionPanels>
        <VAutocomplete
            v-if="!articleOnly && isEditingSku && skuOptions.length"
            v-model="editingId"
            label="SKU interno para editar"
            :items="skuOptions"
            item-title="label"
            item-value="id"
            :disabled="isBusy"
            clearable
        />
        <template v-if="isEditingSku && editing">
            <p v-if="articleOnly">
                SKU actual:
                <strong>{{ editing.sku }}</strong>
            </p>
            <VTextField
                v-model="editedSuffix"
                label="Nuevo SKU interno"
                :prefix="skuPrefix"
                :disabled="isBusy"
                maxlength="25"
                hint="Usa al menos una letra. Deja vacío para mostrar el SKU automático."
                persistent-hint
                @keydown.enter.stop.prevent="saveSku"
            />
            <VBtn
                v-if="!articleOnly"
                type="button"
                variant="outlined"
                :disabled="isBusy"
                @click="saveSku"
            >
                Guardar SKU
            </VBtn>
        </template>
        <p
            v-if="rows?.length === 0"
            role="status"
        >
            No hay códigos que coincidan con los filtros.
        </p>
    </RecordEditorDialog>
    <Teleport
        v-if="!isEditingSku && labels?.length"
        to="body"
    >
        <section
            class="nexus-barcode-book"
            aria-label="Libro de códigos para imprimir"
        >
            <header>
                <h1>Libro de códigos para {{ scope === 'offers' ? 'Salidas' : 'Compras' }}</h1>
                <p>{{ generatedAt }} · {{ labels.length }} códigos</p>
            </header>
            <div class="barcode-groups">
                <section
                    v-for="family in families"
                    :key="`${family.type}:${family.title}`"
                    :aria-label="family.title"
                >
                    <h2>{{ family.title }}</h2>
                    <template
                        v-for="section in family.sections"
                        :key="section.title"
                    >
                        <h3 v-if="section.title">{{ section.title }}</h3>
                        <ul>
                            <li
                                v-for="label in section.labels"
                                :key="label.sku"
                            >
                                <strong>{{ label.name }}</strong>
                                <span>
                                    {{ label.type === 'MATERIAL' ? 'Material' : 'Consumible' }} ·
                                    {{ label.presentation }} · {{ label.unitSymbol }}
                                    <template v-if="label.base !== null && label.height !== null">
                                        · {{ numberText(label.base) }} ×
                                        {{ numberText(label.height) }}
                                    </template>
                                </span>
                                <span v-if="label.supplier">{{ label.supplier }}</span>
                                <svg
                                    :viewBox="`-10 0 ${label.width} 44`"
                                    :style="{ width: `${label.width * 0.34}mm` }"
                                    aria-hidden="true"
                                >
                                    <path
                                        :d="label.path"
                                        fill="black"
                                    />
                                </svg>
                                <code>{{ label.sku }}</code>
                            </li>
                        </ul>
                    </template>
                </section>
            </div>
        </section>
    </Teleport>
</template>

<style>
.barcode-advanced-title {
    min-width: 0;
}

.barcode-advanced-title small {
    display: block;
    overflow: hidden;
    margin-top: 0.3rem;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.barcode-advanced-fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
}

.nexus-barcode-book {
    display: none;
}

@media print {
    html:has(> body > .nexus-barcode-book) {
        position: static !important;
        height: auto !important;
        overflow: visible !important;
        padding: 0 !important;
    }

    body:has(> .nexus-barcode-book) {
        margin: 0;
        color: black;
        background: white;
    }

    body:has(> .nexus-barcode-book) > :not(.nexus-barcode-book) {
        display: none !important;
    }

    .nexus-barcode-book {
        display: block;
        font: 10pt/1.35 sans-serif;
    }

    .nexus-barcode-book header {
        margin-bottom: 5mm;
    }

    .nexus-barcode-book .barcode-groups {
        columns: 2 82mm;
        column-gap: 4mm;
    }

    .nexus-barcode-book h2,
    .nexus-barcode-book h3 {
        break-after: avoid;
        margin: 0 0 2mm;
    }

    .nexus-barcode-book h2 {
        font-size: 12pt;
    }

    .nexus-barcode-book h3 {
        font-size: 10.5pt;
    }

    .nexus-barcode-book ul {
        margin: 0 0 3mm;
        padding: 0;
        list-style: none;
    }

    .nexus-barcode-book li {
        break-inside: avoid;
        padding: 2mm 3mm;
        margin-bottom: 2mm;
        border: 1px solid #888;
        overflow-wrap: anywhere;
    }

    .nexus-barcode-book li > * {
        display: block;
    }

    .nexus-barcode-book svg {
        max-width: 100%;
        height: auto;
        margin-top: 1.5mm;
    }
}
</style>
