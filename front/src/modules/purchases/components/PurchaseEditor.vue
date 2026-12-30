<script setup lang="ts">
import { getReadOnlyFieldProps } from '../../../shared/ui/readOnlyField.js';
import { VRow, VCol } from 'vuetify/components/VGrid';
import WrappingTextField from '../../../shared/components/WrappingTextField.vue';
import DateField from '../../../shared/components/DateField.vue';
import { VTextarea } from 'vuetify/components/VTextarea';
import { VRadioGroup } from 'vuetify/components/VRadioGroup';
import { VRadio } from 'vuetify/components/VRadio';
import { VAlert } from 'vuetify/components/VAlert';
import { FORM_FIELD_LIMITS } from '@nexus/input-validation';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import PurchaseTotals from './PurchaseTotals.vue';
import type { LookupItem, LookupState } from '../../../shared/lookup.js';
import type { PurchaseValues, PurchaseField, PurchaseDetail } from '../purchase.js';
import PurchaseDetailsTable from './PurchaseDetailsTable.vue';

defineProps<{
    title: string;
    itemLabel: string;
    showSku: boolean;
    values: PurchaseValues;
    errors: Partial<Record<PurchaseField, string>>;
    message: string;
    isSubmitting: boolean;
    isConflicted: boolean;
    isReadOnly: boolean;
    isChanging: boolean;
    isEditing: boolean;
    canChangeDetails: boolean;
    canCreateSupplier: boolean;
    canSuppliers: boolean;
    canPersons: boolean;
    suppliers: LookupState;
    persons: LookupState;
    supplier?: LookupItem;
    receiver?: LookupItem;
    details: PurchaseDetail[];
    totals: { quantity: number; net: number; gross: number };
}>();
const emit = defineEmits<{
    update: [field: PurchaseField, value: string | boolean];
    blur: [field: PurchaseField];
    search: [kind: 'suppliers' | 'persons', value: string];
    more: [kind: 'suppliers' | 'persons'];
    retry: [kind: 'suppliers' | 'persons'];
    createSupplier: [search: string];
    remove: [id: string];
    correct: [detail: PurchaseDetail];
    cancel: [detail: PurchaseDetail];
    submit: [];
    close: [];
    reload: [];
}>();
</script>

<template>
    <RecordEditorDialog
        :title="title"
        eyebrow="COMPRAS"
        :message="message"
        :is-submitting="isSubmitting || isChanging"
        :retain-focus="!isChanging"
        :is-conflicted="isConflicted"
        :show-submit="!isReadOnly"
        :max-width="1380"
        :submit-label="isEditing ? 'Actualizar' : 'Guardar'"
        close-label="Regresar"
        @submit="emit('submit')"
        @close="emit('close')"
        @reload="emit('reload')"
    >
        <slot name="draft-feedback" />
        <slot name="registration-option" />
        <section aria-label="Encabezado de compra">
            <h3 class="purchase-section-title">Datos de la compra</h3>
            <VRow>
                <VCol
                    cols="12"
                    md="6"
                >
                    <VRadioGroup
                        :model-value="values.isInvoiced"
                        inline
                        hide-details
                        label="Tipo de comprobante"
                        :disabled="isSubmitting || isReadOnly"
                        @update:model-value="emit('update', 'isInvoiced', $event === true)"
                    >
                        <VRadio
                            label="Factura"
                            :value="true"
                        />
                        <VRadio
                            label="Remisión"
                            :value="false"
                        />
                    </VRadioGroup>
                </VCol>
                <VCol
                    v-if="values.isInvoiced"
                    cols="12"
                    md="6"
                >
                    <WrappingTextField
                        label="Número de Factura"
                        :model-value="values.invoice"
                        :maxlength="FORM_FIELD_LIMITS.INVOICE"
                        :readonly="isReadOnly"
                        :disabled="isSubmitting"
                        :error-messages="errors.invoice"
                        @update:model-value="emit('update', 'invoice', $event ?? '')"
                        @blur="emit('blur', 'invoice')"
                    />
                </VCol>
            </VRow>
            <VRow>
                <VCol
                    cols="12"
                    md="6"
                >
                    <WrappingTextField
                        v-if="isEditing || isReadOnly"
                        label="Proveedor"
                        :model-value="supplier?.title ?? ''"
                        readonly
                    />
                    <RemoteSelect
                        v-else
                        label="Proveedor"
                        :model-value="values.supplierId"
                        :state="suppliers"
                        :error="errors.supplierId"
                        :initial-option="supplier"
                        :is-disabled="isSubmitting || !canSuppliers"
                        :hint="!canSuppliers ? 'Sin permiso para consultar proveedores.' : ''"
                        :create-label="canCreateSupplier ? 'Registrar proveedor' : undefined"
                        @create="emit('createSupplier', $event)"
                        @update:model-value="emit('update', 'supplierId', $event)"
                        @blur="emit('blur', 'supplierId')"
                        @search="emit('search', 'suppliers', $event)"
                        @more="emit('more', 'suppliers')"
                        @retry="emit('retry', 'suppliers')"
                    />
                </VCol>
                <VCol
                    cols="12"
                    md="6"
                >
                    <RemoteSelect
                        label="Persona que recibe"
                        :model-value="values.receivedById"
                        :state="persons"
                        :error="errors.receivedById"
                        :initial-option="receiver"
                        :is-disabled="isSubmitting || isReadOnly || !canPersons"
                        :hint="
                            !canPersons && !isReadOnly ? 'Sin permiso para consultar personas.' : ''
                        "
                        @update:model-value="emit('update', 'receivedById', $event)"
                        @blur="emit('blur', 'receivedById')"
                        @search="emit('search', 'persons', $event)"
                        @more="emit('more', 'persons')"
                        @retry="emit('retry', 'persons')"
                    />
                </VCol>
                <VCol
                    cols="12"
                    md="6"
                >
                    <DateField
                        label="Fecha y hora de recepción:"
                        type="datetime-local"
                        hint="Hora de Ciudad de México."
                        persistent-hint
                        :model-value="values.receptionDate"
                        :readonly="isReadOnly"
                        :disabled="isSubmitting"
                        :error-messages="errors.receptionDate"
                        @update:model-value="emit('update', 'receptionDate', $event ?? '')"
                        @blur="emit('blur', 'receptionDate')"
                    />
                </VCol>
                <VCol cols="12">
                    <VTextarea
                        label="Observaciones"
                        :model-value="values.observations"
                        :maxlength="FORM_FIELD_LIMITS.OBSERVATIONS"
                        v-bind="getReadOnlyFieldProps(isReadOnly)"
                        :disabled="isSubmitting"
                        :error-messages="errors.observations"
                        rows="4"
                        @update:model-value="emit('update', 'observations', $event ?? '')"
                        @blur="emit('blur', 'observations')"
                    />
                </VCol>
            </VRow>
        </section>
        <section aria-label="Detalles de compra">
            <h3 class="purchase-section-title">Detalles de la compra</h3>
            <p
                v-if="!isReadOnly && !supplier"
                class="text-body-2 text-medium-emphasis mb-3"
            >
                Selecciona primero un proveedor para agregar detalles.
            </p>
            <p
                v-if="isEditing"
                class="mb-3"
            >
                Los detalles guardados se conservan. Para corregirlos o cancelarlos, abre la compra
                en consulta.
            </p>
            <PurchaseDetailsTable
                :item-label="itemLabel"
                :show-sku="showSku"
                :rows="details"
                :can-change="canChangeDetails"
                :can-remove="!isReadOnly"
                :is-disabled="isSubmitting"
                @remove="emit('remove', $event)"
                @correct="emit('correct', $event)"
                @cancel="emit('cancel', $event)"
            >
                <template
                    v-if="!isReadOnly"
                    #entry="{ columns }"
                >
                    <slot
                        name="entry"
                        :columns="columns"
                    />
                </template>
            </PurchaseDetailsTable>
            <VAlert
                v-if="errors.details"
                data-field-error
                tabindex="-1"
                type="error"
                role="alert"
                variant="tonal"
                class="mt-3"
            >
                {{ errors.details }}
            </VAlert>
        </section>
        <PurchaseTotals :totals="totals" />
        <template #actions><slot name="actions" /></template>
    </RecordEditorDialog>
</template>

<style scoped>
.purchase-section-title {
    color: rgb(var(--v-theme-primary));
    font-size: 1rem;
    margin-bottom: 1rem;
}
</style>
