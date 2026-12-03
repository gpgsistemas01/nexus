<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import { DECIMAL_INPUT_FORMAT } from '@nexus/input-validation';
import { useIssueLineEntry } from '../composables/useIssueLineEntry.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import type { IssueResource, IssueDetail } from '../issue.js';
import IssueLineEntryForm from '../components/IssueLineEntryForm.vue';

const props = defineProps<{
    columns: string[];
    resource: IssueResource;
    isDisabled: boolean;
    canRead: boolean;
    onlyInStock: boolean;
    isWarehouse: boolean;
}>();
const emit = defineEmits<{ add: [line: IssueDetail] }>();
const form = useTemplateRef<InstanceType<typeof IssueLineEntryForm>>('form');
const entry = useIssueLineEntry({
    resource: props.resource,
    isDisabled: () => props.isDisabled,
    canRead: () => props.canRead,
    onlyInStock: props.onlyInStock,
    isWarehouse: () => props.isWarehouse,
    onAdd: (line) => {
        emit('add', line);
        void nextTick(() => form.value?.focusArticle());
    },
});
</script>

<template>
    <IssueLineEntryForm
        ref="form"
        :columns="columns"
        :label="ISSUE_CONFIG[resource].item"
        :values="entry.values"
        :errors="entry.errors.value"
        :state="entry.items.state.value"
        :selected="entry.selected.value"
        :presentation="entry.presentation.value"
        :is-roll="entry.isRoll.value"
        :is-strip="entry.isStrip.value"
        :direct-unit="entry.directUnit.value"
        :show-mode="entry.isRoll.value || (!!entry.directUnit.value && !isWarehouse)"
        :mode-selected="entry.usePresentation.value"
        :can-enter-quantity="entry.canEnterQuantity.value"
        :roll-base="entry.rollBase.value"
        :roll-length="entry.rollLength.value"
        :is-disabled="isDisabled || !canRead"
        :minimum="String(DECIMAL_INPUT_FORMAT.minimumPositive)"
        @update="entry.update"
        @search="entry.searchItems"
        @menu="entry.setMenuOpen"
        @more="entry.items.loadMore"
        @retry="entry.items.retry"
        @add="entry.add"
        @mode="entry.setPresentation"
    />
</template>
