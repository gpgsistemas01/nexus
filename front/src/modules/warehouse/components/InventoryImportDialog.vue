<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { VAlert } from 'vuetify/components/VAlert';
import { VBtn } from 'vuetify/components/VBtn';
import { VFileInput } from 'vuetify/components/VFileInput';
import { VTextField } from 'vuetify/components/VTextField';
import { VPagination } from 'vuetify/components/VPagination';
import { VSelect } from 'vuetify/components/VSelect';
import {
    ARTICLE_IMPORT_RESOURCE,
    INVENTORY_IMPORT_MODES as modes,
    INVENTORY_IMPORT_MODE_LABELS,
    INVENTORY_IMPORT_LIMITS as limits,
} from '@nexus/inventory-imports';
import EditorDialog from '../../../shared/components/EditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import { quantityWithTwoDecimalsText } from '../../../shared/utils/formatNumbers.js';
import { IMPORT_FIELD_LABELS, isInventoryImportMode } from '../inventoryImport.js';
import type {
    ImportValue,
    InventoryImportBatch,
    InventoryImportMode,
    InventoryImportResource,
} from '../inventoryImport.js';
import type { LookupState } from '../../../shared/lookup.js';

const props = defineProps<{
    resource: InventoryImportResource;
    mode: InventoryImportMode;
    availableModes: readonly InventoryImportMode[];
    batch: InventoryImportBatch | null;
    file: File | null;
    isWorking: boolean;
    isDownloading: boolean;
    canConfirm: boolean;
    recoveryRequired: boolean;
    error: string;
    downloadError: string;
    suppliers: LookupState;
    supplierId: string;
    search: string;
    canReadSuppliers: boolean;
}>();
const emit = defineEmits<{
    file: [value: File | null];
    mode: [value: InventoryImportMode];
    prepare: [];
    confirm: [];
    recover: [];
    discard: [];
    close: [];
    template: [];
    errors: [];
    supplier: [value: string];
    search: [value: string];
    searchSuppliers: [value: string];
    moreSuppliers: [];
    retrySuppliers: [];
}>();
const page = ref(1);
watch(
    () => props.batch?.id,
    () => {
        page.value = 1;
    },
);
const preview = computed(() => props.batch?.result ?? props.batch?.preview);
const adjustment = computed(() => props.batch?.result?.adjustment);
const adjustmentCapture = computed(() => {
    if (props.batch?.mode !== modes.ADJUST) return null;

    const changed = preview.value?.rows.filter((row) => row.action === 'update') ?? [];
    const capture = changed[0]?.details;
    if (!capture?.reason || !capture.observations) return null;

    if (
        changed.some(
            ({ details }) =>
                details.reason !== capture.reason || details.observations !== capture.observations,
        )
    )
        return null;

    return { reason: capture.reason, observations: capture.observations };
});
const adjustmentHasNoChanges = computed(
    () => props.batch?.mode === modes.ADJUST && props.batch.result?.summary.updates === 0,
);
const modeOptions = computed(() =>
    props.availableModes.map((value) => ({
        value,
        title: INVENTORY_IMPORT_MODE_LABELS[value],
    })),
);
const commonCreateObservation = computed(() => {
    if (props.mode !== modes.CREATE || props.resource === ARTICLE_IMPORT_RESOURCE) return '';

    const list = preview.value?.rows ?? [];
    const observation = list[0]?.details.observations;
    return typeof observation === 'string' &&
        list.every((row) => row.details.observations === observation)
        ? observation
        : '';
});
const modeLabel = computed(() => INVENTORY_IMPORT_MODE_LABELS[props.mode]);
const isArticle = computed(() => props.resource === ARTICLE_IMPORT_RESOURCE);
const operationHint = computed(() => {
    if (isArticle.value)
        return props.mode === modes.CREATE
            ? 'Registra materiales y consumibles en el catálogo sin crear existencias.'
            : 'Descarga los artículos con sus IDs y versiones. Con proveedor vinculado, conserva presentación, unidad y medidas. Cambia el tipo sólo si no hay operaciones pendientes.';

    if (props.mode === modes.CREATE)
        return 'Captura la cantidad inicial por fila. Si necesitas una observación para el lote, escríbela en Instrucciones (B4). Usa las opciones completas de Catalogos.';

    if (props.mode === modes.ADJUST)
        return `Descarga la plantilla actual y súbela dentro de las ${limits.stockCountTemplateHours} horas. En Datos, captura el Stock contado de los registros que hayas contado. Las celdas en blanco se omiten. Cero es válido. Si hay cambios, captura el motivo y las observaciones una sola vez en Instrucciones. Conserva las columnas grises y evita movimientos durante el conteo.`;

    return props.resource === 'wastes'
        ? 'Descarga los registros con sus IDs y versiones. Edita nombre, mínimo, costo o activo y conserva las columnas grises.'
        : 'Descarga los registros con sus IDs y versiones. Edita el mínimo, costo o estado por proveedor y conserva las columnas grises.';
});
const supplierLabel = computed(() =>
    props.mode === modes.CREATE
        ? 'Limitar proveedores disponibles'
        : 'Filtrar registros por proveedor',
);
const supplierHint = computed(() =>
    props.mode === modes.CREATE
        ? props.resource === 'wastes'
            ? 'Obligatorio para Alta de merma; determina qué materiales aparecen como referencia en Catalogos.'
            : 'En Alta limita las opciones del desplegable Proveedor; no filtra filas de inventario.'
        : 'La plantilla incluirá sólo los registros asociados a este proveedor. Déjalo vacío para incluir todos.',
);
const showSearch = computed(() => props.mode !== modes.CREATE || props.resource === 'wastes');
const names = {
    materials: 'materiales',
    consumables: 'consumibles',
    wastes: 'mermas',
    [ARTICLE_IMPORT_RESOURCE]: 'artículos',
};
const searchLabel = computed(() =>
    props.mode === modes.CREATE
        ? 'Buscar material de referencia por nombre'
        : `Filtrar ${names[props.resource]} por nombre`,
);
const searchHint = computed(() =>
    isArticle.value
        ? 'Incluye artículos cuyo nombre contenga este texto.'
        : props.mode === modes.CREATE
          ? 'Reduce las opciones de Material de referencia en Catalogos para el proveedor elegido; no filtra filas de merma.'
          : 'Incluye sólo registros cuyo nombre contenga este texto. Déjalo vacío para incluir todos; combinado con proveedor ayuda a acotar plantillas de más de 500 filas.',
);
const rows = computed(
    () => preview.value?.rows.slice((page.value - 1) * 10, page.value * 10) ?? [],
);
const actions = {
    create: 'Nuevo',
    update: 'Actualizar',
    unchanged: 'Sin cambios',
    skipped: 'Sin conteo',
    error: 'Corregir',
};

const text = (value: ImportValue | undefined, key: string) => {
    if (key === 'convertedQuantity' && typeof value === 'number')
        return quantityWithTwoDecimalsText(value);

    return value === true
        ? 'Sí'
        : value === false
          ? 'No'
          : value == null || value === ''
            ? '—'
            : String(value);
};

const details = (value: Record<string, ImportValue>) =>
    Object.entries(value).filter(
        ([key, content]) =>
            IMPORT_FIELD_LABELS[key] &&
            content !== null &&
            content !== '' &&
            !(adjustmentCapture.value && ['reason', 'observations'].includes(key)) &&
            !(commonCreateObservation.value && key === 'observations') &&
            !(adjustment.value && key === 'adjustmentReference'),
    );

const locked = computed(() => props.isWorking || props.isDownloading);

const selectMode = (value: unknown) => {
    if (isInventoryImportMode(value)) emit('mode', value);
};
</script>

<template>
    <EditorDialog
        :title="`Importar Excel de ${names[resource]}`"
        :is-submitting="locked"
        :show-submit="!batch && !recoveryRequired"
        :is-submit-disabled="!file"
        submit-label="Validar archivo"
        :note="`Hasta ${limits.maxRows} filas y ${limits.maxBytes / (1024 * 1024)} MiB. La confirmación aplica los cambios en un solo lote.`"
        @close="emit('close')"
        @submit="emit('prepare')"
    >
        <VAlert
            v-if="recoveryRequired"
            type="warning"
            variant="tonal"
            class="mb-4"
        >
            Hay una confirmación pendiente. Revisa su estado antes de subir otro archivo; el
            reintento usa la misma clave para evitar duplicados.
            <VBtn
                class="mt-2"
                variant="outlined"
                :disabled="locked"
                @click="emit('recover')"
            >
                Revisar y reintentar confirmación
            </VBtn>
        </VAlert>
        <template v-if="!batch && !recoveryRequired">
            <VSelect
                :model-value="mode"
                :items="modeOptions"
                label="Operación del archivo"
                :disabled="locked"
                class="mb-4"
                @update:model-value="selectMode"
            />
            <p class="mb-4">{{ operationHint }}</p>
            <p class="mb-4">
                Aplica una sola operación por archivo. Descarga su plantilla y selecciona esa misma
                operación al cargarla. Un duplicado o error bloquea todo el archivo. Cambiar la
                operación retira el archivo seleccionado.
            </p>
            <VAlert
                type="info"
                variant="tonal"
                class="mb-4"
            >
                <template v-if="isArticle">
                    En
                    <strong>Datos</strong>
                    , usa las opciones de
                    <strong>Catalogos</strong>
                    . Captura base y altura juntas cuando correspondan.
                    <template v-if="mode === modes.UPDATE">
                        Conserva las columnas grises de ID y versión.
                    </template>
                </template>
                <template v-else>
                    Las columnas grises son referencias que debes conservar sin editar; las blancas
                    son los campos que puedes capturar para esta operación. La hoja
                    <strong>Catalogos</strong>
                    contiene opciones para las listas desplegables, no registros de inventario.
                    Elige la opción completa tal como aparece; si incluye un ID, no lo escribas por
                    separado.
                    <template v-if="mode === modes.CREATE">
                        En Alta de Materiales/Consumibles, Proveedor sólo limita las opciones de esa
                        lista y no las filas nuevas. En Alta de Mermas, es obligatorio y determina
                        los materiales disponibles como referencia.
                    </template>
                </template>
            </VAlert>
            <VAlert
                v-if="mode !== modes.CREATE"
                type="info"
                variant="tonal"
                class="mb-4"
            >
                <template v-if="isArticle">
                    Filtra por nombre para incluir sólo los artículos que vas a editar.
                </template>
                <template v-else>
                    En edición y ajuste, Proveedor y Nombre determinan qué registros entran en la
                    plantilla. Déjalos vacíos para incluir todos.
                </template>
                Se incluyen hasta {{ limits.maxRows }} filas; si hay más, acota con esos filtros y
                descarga grupos separados. No se entrega una plantilla parcial. Cada archivo también
                debe pesar como máximo {{ limits.maxBytes / (1024 * 1024) }} MiB.
            </VAlert>
            <div class="template-controls">
                <div class="template-fields">
                    <RemoteSelect
                        v-if="canReadSuppliers"
                        :label="supplierLabel"
                        :model-value="supplierId"
                        :state="suppliers"
                        :is-disabled="locked"
                        :hint="supplierHint"
                        persistent-hint
                        @update:model-value="emit('supplier', $event)"
                        @search="emit('searchSuppliers', $event)"
                        @more="emit('moreSuppliers')"
                        @retry="emit('retrySuppliers')"
                    />
                    <VTextField
                        v-if="showSearch"
                        :model-value="search"
                        :label="searchLabel"
                        :hint="searchHint"
                        persistent-hint
                        :disabled="locked"
                        :maxlength="limits.maxSearchLength"
                        @update:model-value="emit('search', $event)"
                    />
                </div>
                <VBtn
                    variant="outlined"
                    :disabled="
                        locked || (resource === 'wastes' && mode === modes.CREATE && !supplierId)
                    "
                    :loading="isDownloading"
                    @click="emit('template')"
                >
                    Descargar plantilla
                </VBtn>
                <VFileInput
                    :model-value="file"
                    label="Archivo Excel (.xlsx)"
                    accept=".xlsx"
                    :disabled="locked"
                    show-size
                    clearable
                    @update:model-value="
                        emit('file', Array.isArray($event) ? ($event[0] ?? null) : $event)
                    "
                />
                <p class="retention-note">
                    El servidor descarta el archivo después del análisis. El borrador vence en
                    {{ limits.draftHours }} horas. El original de tu equipo permanece bajo tu
                    control.
                </p>
            </div>
        </template>
        <template v-if="batch">
            <p class="mb-2">
                Operación del archivo:
                <strong>{{ modeLabel }}</strong>
            </p>
            <p class="retention-note mb-3">Referencia: {{ batch.id }}</p>
            <VAlert
                v-if="batch.status === 'COMPLETED'"
                type="success"
                variant="tonal"
                class="mb-4"
            >
                <template v-if="adjustment">
                    Ajuste aplicado. Folio
                    <strong>{{ adjustment.referenceNumber }}</strong>
                    .
                </template>
                <template v-else-if="adjustmentHasNoChanges">
                    Importación confirmada sin cambios de existencias.
                </template>
                <template v-else>
                    {{
                        isArticle
                            ? 'Importación confirmada. El catálogo de artículos se actualizó.'
                            : 'Importación confirmada. El inventario se actualizó.'
                    }}
                </template>
            </VAlert>
            <VAlert
                v-else-if="['CANCELED', 'EXPIRED'].includes(batch.status)"
                type="info"
                variant="tonal"
                class="mb-4"
            >
                El borrador fue descartado o venció. Descarga una plantilla nueva.
            </VAlert>
            <template v-if="preview">
                <VAlert
                    v-if="batch.status === 'DRAFT' && !recoveryRequired"
                    :type="preview.summary.errors ? 'warning' : 'info'"
                    variant="tonal"
                    class="mb-4"
                    :role="preview.summary.errors ? 'alert' : 'status'"
                >
                    {{
                        preview.summary.errors
                            ? 'No se ha guardado ninguna fila. Corrige todos los errores o duplicados y vuelve a validar el archivo.'
                            : 'Esta es una vista previa. Todavía no se ha guardado ningún cambio; revisa las filas y confirma la importación.'
                    }}
                </VAlert>
                <p class="mb-3">
                    {{ batch.status === 'COMPLETED' ? 'Resultado de' : 'Vista previa de' }}
                    <strong>{{ batch.filename }}</strong>
                    : {{ preview.summary.creates }} nuevos, {{ preview.summary.updates }} cambios,
                    <template v-if="preview.summary.skipped">
                        {{ preview.summary.skipped }} sin conteo,
                    </template>
                    {{ preview.summary.unchanged }} sin cambios y {{ preview.summary.errors }} con
                    errores.
                </p>
                <VAlert
                    v-if="preview.summary.skipped"
                    type="info"
                    variant="tonal"
                    role="status"
                    class="mb-4"
                >
                    Las filas marcadas como
                    <strong>Sin conteo</strong>
                    tienen
                    <strong>Stock contado</strong>
                    en blanco y se omiten del ajuste.
                    <template v-if="canConfirm">
                        Puedes confirmar la importación dejando esas filas en blanco. Si quieres
                        incluirlas, descarta el borrador, completa el conteo en Excel y vuelve a
                        validar el archivo.
                    </template>
                </VAlert>
                <dl
                    v-if="adjustmentCapture"
                    class="preview-values mb-4"
                >
                    <dt>Motivo del ajuste</dt>
                    <dd>{{ adjustmentCapture.reason }}</dd>
                    <dt>Observaciones del ajuste</dt>
                    <dd>{{ adjustmentCapture.observations }}</dd>
                </dl>
                <dl
                    v-if="commonCreateObservation"
                    class="preview-values mb-4"
                >
                    <dt>Observaciones del alta</dt>
                    <dd>{{ commonCreateObservation }}</dd>
                </dl>
                <VAlert
                    v-if="mode === modes.UPDATE && !isArticle && resource !== 'wastes'"
                    type="info"
                    variant="tonal"
                    class="mb-4"
                >
                    El mínimo, costo y estado corresponden al proveedor de cada fila.
                </VAlert>
                <VBtn
                    v-if="preview.summary.errors && batch.status === 'DRAFT'"
                    variant="outlined"
                    :disabled="locked"
                    class="mb-4"
                    @click="emit('errors')"
                >
                    Descargar errores
                </VBtn>
                <ol class="preview-rows">
                    <li
                        v-for="row in rows"
                        :key="row.row"
                        class="preview-row"
                    >
                        <p>
                            <strong>Fila {{ row.row }}: {{ row.name }}</strong>
                            · {{ actions[row.action] }}
                        </p>
                        <dl class="preview-values">
                            <template
                                v-for="[key, value] in details(row.details)"
                                :key="key"
                            >
                                <dt>{{ IMPORT_FIELD_LABELS[key] }}</dt>
                                <dd>
                                    {{ text(value, key) }}
                                </dd>
                            </template>
                            <template
                                v-for="(value, key) in row.after"
                                :key="key"
                            >
                                <dt>{{ IMPORT_FIELD_LABELS[key] ?? key }}</dt>
                                <dd>
                                    <template v-if="row.before && row.before[key] !== value">
                                        {{ text(row.before[key], key) }} →
                                    </template>
                                    {{ text(value, key) }}
                                </dd>
                            </template>
                        </dl>
                        <p
                            v-for="issue in row.errors"
                            :key="`${issue.column}:${issue.code}`"
                            class="text-error"
                        >
                            {{ issue.column }}: {{ issue.message }}
                        </p>
                        <p
                            v-for="warning in row.warnings"
                            :key="warning"
                            class="text-warning"
                        >
                            {{ warning }}
                        </p>
                    </li>
                </ol>
                <VPagination
                    v-if="preview.rows.length > 10"
                    v-model="page"
                    :length="Math.ceil(preview.rows.length / 10)"
                    :total-visible="3"
                    aria-label="Páginas de la vista previa"
                />
            </template>
        </template>
        <template #feedback>
            <VAlert
                v-if="error || downloadError"
                type="error"
                variant="tonal"
                density="compact"
                class="import-error"
                role="alert"
            >
                {{ error || downloadError }}
            </VAlert>
        </template>
        <template #actions>
            <VBtn
                v-if="batch || recoveryRequired"
                variant="outlined"
                :disabled="locked"
                @click="emit('discard')"
            >
                {{ batch?.status === 'COMPLETED' ? 'Otro archivo' : 'Descartar borrador' }}
            </VBtn>
            <VBtn
                v-if="canConfirm"
                color="primary"
                variant="flat"
                :disabled="locked"
                @click="emit('confirm')"
            >
                Confirmar importación
            </VBtn>
        </template>
    </EditorDialog>
</template>

<style scoped>
.import-error {
    flex: 0 0 100%;
    min-width: 0;
    overflow-wrap: anywhere;
}
.template-fields {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: 1rem;
}
.template-controls {
    display: grid;
    gap: 1rem;
}
.template-controls > .v-btn {
    justify-self: start;
}
.preview-rows {
    list-style: none;
    padding: 0;
    display: grid;
    gap: 1rem;
}
.preview-row {
    padding: 1rem;
    border: 1px solid rgba(var(--v-theme-primary), 0.2);
    border-radius: 0.75rem;
    overflow-wrap: anywhere;
}
.preview-values {
    display: grid;
    grid-template-columns: minmax(90px, 1fr) minmax(0, 2fr);
    gap: 0.25rem 0.75rem;
    margin-block: 0.75rem;
    font-size: 0.85rem;
}
.preview-values dt {
    font-weight: 600;
}
.preview-values dd {
    margin: 0;
}
.retention-note {
    color: rgb(var(--v-theme-muted));
    font-size: 0.8rem;
    margin: 0;
}
</style>
