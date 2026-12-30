<script setup lang="ts">
import { computed } from 'vue';
import { VAlert } from 'vuetify/components/VAlert';
import { VBtn } from 'vuetify/components/VBtn';
import { PERMISSIONS } from '@nexus/permissions';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import { usePurchaseEditor } from '../composables/usePurchaseEditor.js';
import { PURCHASE_CONFIG } from '../purchaseConfig.js';
import PurchaseEditor from '../components/PurchaseEditor.vue';
import ManualAdjustmentAction from '../../warehouse/pages/ManualAdjustmentAction.vue';
import PurchaseLineEntryPage from './PurchaseLineEntryPage.vue';
import { canEditPurchase } from '../purchaseRules.js';
import type { PurchaseResource, PurchaseTarget, PurchaseDetail } from '../purchase.js';
import type { ItemCreation } from '../../../shared/lookup.js';
import type { MutationConfirmation } from '../../../shared/http/recordContract.js';
import type { LookupCreation } from '../../../shared/lookup.js';

import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';

const props = defineProps<{
    resource: PurchaseResource;
    target: PurchaseTarget;
    draft?: DocumentDraft;
    canChangeDetails: boolean;
    isChanging: boolean;
}>();
const emit = defineEmits<{
    saved: [confirmation: MutationConfirmation];
    close: [];
    reload: [];
    edit: [];
    correct: [detail: PurchaseDetail];
    cancel: [detail: PurchaseDetail];
    createSupplier: [request: LookupCreation];
    createItem: [request: ItemCreation];
}>();
const { has, onDenied } = usePageAccess();
const editor = usePurchaseEditor({
    resource: props.resource,
    target: props.target,
    draft: props.draft,
    has,
    onSaved: (confirmation) => emit('saved', confirmation),
    onDenied,
});
const {
    values,
    errors,
    message,
    isSubmitting,
    isConflicted,
    supplier,
    receiverSeed,
    suppliers,
    persons,
    totals,
} = editor;
const document = props.target.action === 'create' ? undefined : props.target.document;
const details = computed(() => [...(document?.details ?? []), ...values.details]);
const canReadItems = computed(() => has(PERMISSIONS.MATERIALS_READ));
const canCreateItem = computed(
    () =>
        canReadItems.value &&
        has(PERMISSIONS.MATERIALS_WRITE) &&
        has(PERMISSIONS.PRESENTATIONS_READ) &&
        has(PERMISSIONS.UNIT_MEASURES_READ),
);
const purchase = PURCHASE_CONFIG[props.resource];
const entityLabel = `compra de ${purchase.label.toLowerCase()}`;
const title = document
    ? `${props.target.action === 'edit' ? 'Editar' : 'Consultar'} ${entityLabel} - Folio ${document.referenceNumber}`
    : `Registrar ${entityLabel}`;
</script>

<template>
    <PurchaseEditor
        :show-sku="has(PERMISSIONS.MATERIAL_CATALOGS_MANAGE)"
        :title="title"
        :item-label="purchase.item"
        :values="values"
        :errors="errors"
        :message="message"
        :is-submitting="isSubmitting"
        :is-conflicted="isConflicted"
        :is-read-only="editor.isReadOnly"
        :is-changing="isChanging"
        :is-editing="target.action === 'edit'"
        :suppliers="suppliers.state.value"
        :persons="persons.state.value"
        :can-suppliers="editor.canSuppliers.value"
        :can-persons="editor.canPersons.value"
        :supplier="supplier"
        :receiver="receiverSeed"
        :details="details"
        :totals="totals"
        :can-change-details="
            canChangeDetails && target.action === 'view' && !!document && canEditPurchase(document)
        "
        :can-create-supplier="has(PERMISSIONS.SUPPLIERS_MANAGE) && editor.canSuppliers.value"
        @update="editor.update"
        @blur="editor.blur"
        @search="(kind, value) => editor[kind].updateSearch(value)"
        @more="editor[$event].loadMore()"
        @retry="editor[$event].retry()"
        @submit="editor.submit"
        @close="emit('close')"
        @reload="emit('reload')"
        @remove="editor.removeDetail"
        @correct="emit('correct', $event)"
        @cancel="emit('cancel', $event)"
        @create-supplier="
            emit('createSupplier', { search: $event, onCreated: editor.selectCreatedSupplier })
        "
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
            v-if="target.action === 'create'"
            #registration-option
        >
            <ManualAdjustmentAction
                :resource="resource"
                :is-disabled="isSubmitting"
                @applied="emit('close')"
            />
        </template>
        <template #actions>
            <VBtn
                v-if="target.action === 'view' && document && canEditPurchase(document)"
                :disabled="!canChangeDetails"
                color="primary"
                variant="flat"
                @click="emit('edit')"
            >
                Editar compra
            </VBtn>
        </template>
        <template #entry="{ columns }">
            <PurchaseLineEntryPage
                v-if="supplier && !editor.isReadOnly"
                :key="supplier.id"
                :columns="columns"
                :draft="draft"
                :resource="resource"
                :supplier="supplier"
                :is-disabled="isSubmitting"
                :can-read="canReadItems"
                :can-create="canCreateItem"
                @add="editor.addDetail"
                @create="emit('createItem', $event)"
            />
        </template>
    </PurchaseEditor>
</template>
