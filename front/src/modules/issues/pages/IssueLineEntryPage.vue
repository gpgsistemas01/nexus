<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import { DECIMAL_INPUT_FORMAT } from '@nexus/input-validation';
import { useIssueLineEntry } from '../composables/useIssueLineEntry.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import BarcodeLookup from '../../../shared/components/BarcodeLookup.vue';
import { draftOption } from '../../../shared/composables/useDocumentDraft.js';
import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';
import { useBarcodeLookup } from '../../../shared/composables/useBarcodeLookup.js';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { issueLookupService } from '../services/issueLookupService.js';
import type { IssueResource, IssueDetail } from '../issue.js';
import IssueLineEntryForm from '../components/IssueLineEntryForm.vue';

const props = defineProps<{
    columns: string[];
    draft?: DocumentDraft;
    resource: IssueResource;
    isDisabled: boolean;
    canRead: boolean;
    onlyInStock: boolean;
    isWarehouse: boolean;
}>();
const emit = defineEmits<{ add: [line: IssueDetail] }>();
const form = useTemplateRef<InstanceType<typeof IssueLineEntryForm>>('form');
const scanner = useTemplateRef<InstanceType<typeof BarcodeLookup>>('scanner');
const entry = useIssueLineEntry({
    resource: props.resource,
    initialDraft: props.draft?.line.value,
    isDisabled: () => props.isDisabled,
    canRead: () => props.canRead,
    onlyInStock: props.onlyInStock,
    isWarehouse: () => props.isWarehouse,
    onAdd: (line) => {
        const focusCode = scan.usedCode.value;
        const sku = scan.selectedCode.value;
        emit('add', sku ? { ...line, sku } : line);
        void nextTick(() => {
            if (entry.isStrip.value) form.value?.focusQuantity();
            else if (focusCode) scanner.value?.focus();
            else form.value?.focusArticle();
        });
    },
});

const { onDenied } = usePageAccess();
const scan = useBarcodeLookup({
    enabled: () =>
        props.columns.includes('sku') &&
        props.canRead &&
        !props.isDisabled &&
        props.resource !== 'wastes',
    selected: () => entry.selected.value,
    request: (barcode, page, barcodePrefix, signal, search = '') =>
        issueLookupService.list(
            {
                kind: 'items',
                resource: props.resource,
                search,
                page,
                showStock: true,
                filters: {
                    ...(barcode && { barcode }),
                    ...(barcode && barcodePrefix && { barcodePrefix: 'true' }),
                    ...(props.onlyInStock && { onlyInStock: 'true' }),
                },
            },
            signal,
        ),
    onDenied,
    onFound: (scanned) => {
        if (!props.canRead || props.isDisabled) return;

        entry.selected.value = scanned;
        entry.update('itemId', scanned.id);
        props.draft?.markChanged();
        void nextTick(() => form.value?.focusQuantity());
    },
});

props.draft?.trackLine(() => ({
    values: { ...entry.values },
    selected: draftOption(entry.selected.value, true),
    stripOrDirect: entry.usePresentation.value,
}));

const add = async () => {
    await entry.add();
    await nextTick();
    form.value?.focusError();
};

const setPresentation = (value: boolean) => {
    entry.setPresentation(value);
    props.draft?.markChanged();
    void nextTick(() => form.value?.focusQuantity());
};

const update = (...args: Parameters<typeof entry.update>) => {
    if (args[0] === 'itemId') scan.fromName();

    entry.update(...args);
    props.draft?.markChanged();
    if (args[0] === 'itemId' && args[1]) void nextTick(() => form.value?.focusQuantity());
};
</script>

<template>
    <IssueLineEntryForm
        ref="form"
        :columns="columns"
        :is-reading-code="scan.isReading.value"
        :label="ISSUE_CONFIG[resource].item"
        :values="entry.values"
        :errors="entry.errors.value"
        :state="entry.items.state.value"
        :selected="entry.selected.value"
        :presentation="entry.presentation.value"
        :is-roll="entry.isRoll.value"
        :is-strip="entry.isStrip.value"
        :direct-unit="entry.directUnit.value"
        :show-mode="entry.canCutRoll.value || (!!entry.directUnit.value && !isWarehouse)"
        :mode-selected="entry.usePresentation.value"
        :can-enter-quantity="entry.canEnterQuantity.value"
        :roll-base="entry.rollBase.value"
        :roll-length="entry.rollLength.value"
        :is-disabled="isDisabled || !canRead"
        :minimum="String(DECIMAL_INPUT_FORMAT.minimumPositive)"
        @update="update"
        @search="entry.searchItems"
        @menu="entry.setMenuOpen"
        @more="entry.items.loadMore"
        @retry="entry.items.retry"
        @add="add"
        @mode="setPresentation"
    >
        <template
            v-if="resource !== 'wastes'"
            #sku
        >
            <BarcodeLookup
                ref="scanner"
                :option="scan.option.value"
                :state="scan.state.value"
                :error="
                    scan.error.value ||
                    (scan.unknownCode.value
                        ? 'No hay un artículo disponible con ese código en esta operación.'
                        : '')
                "
                :is-disabled="!canRead || isDisabled"
                @select="scan.select($event, () => update('itemId', ''))"
                @resolve="scan.submit"
                @search="scan.search"
                @more="scan.more"
                @retry="scan.retry"
            />
        </template>
    </IssueLineEntryForm>
</template>
