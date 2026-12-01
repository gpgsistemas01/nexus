<script setup lang="ts">
import { computed } from 'vue';
import { useForm } from 'vee-validate';
import { VCheckbox } from 'vuetify/components/VCheckbox';
import { VTextField } from 'vuetify/components/VTextField';
import { FORM_FIELD_LIMITS, UUID_V4_PATTERN } from '@nexus/input-validation';
import { usePageAccess } from '../../../app/composables/usePageAccess.js';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import { useRecordForm } from '../../../shared/composables/useRecordForm.js';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import type { LookupItem } from '../../../shared/lookup.js';
import { issueExternalDirectoryService } from '../services/issueExternalDirectoryService.js';
import type { ExternalIssueProvider } from '../services/issueExternalDirectoryService.js';
import { issueLookupService } from '../services/issueLookupService.js';

const props = defineProps<{
    provider?: ExternalIssueProvider;
    fixedDepartment?: LookupItem;
    initialName?: string;
}>();
const emit = defineEmits<{ close: []; reload: []; saved: [provider: ExternalIssueProvider] }>();
const { onDenied } = usePageAccess();
const maxLength = FORM_FIELD_LIMITS.EXTERNAL_ISSUE_PROVIDER_NAME;
const initialDepartment = props.fixedDepartment ?? props.provider?.department;
const form = useForm({
    initialValues: {
        name: props.provider?.name ?? props.initialName?.slice(0, maxLength) ?? '',
        departmentId: initialDepartment?.id ?? '',
        isActive: props.provider?.isActive ?? true,
    },
    validationSchema: {
        name: (name: string) =>
            (name.trim().length > 0 && name.trim().length <= maxLength) ||
            'Capture un nombre válido.',
        departmentId: (id: string) => UUID_V4_PATTERN.test(id) || 'Seleccione el área.',
    },
});
const editor = useRecordForm(form, {
    onSaved: (provider: ExternalIssueProvider) => emit('saved', provider),
    onDenied,
});
const { values, errors } = form;
const departments = useRemoteLookup(
    (search, page, signal) =>
        issueLookupService.list(
            { kind: 'departments', resource: 'materials', search, page },
            signal,
        ),
    computed(() => !props.fixedDepartment && !editor.isSubmitting.value),
);
const submit = editor.handleSubmit((values, signal) =>
    issueExternalDirectoryService.save(values, signal, props.provider),
);
</script>

<template>
    <RecordEditorDialog
        :title="provider ? 'Editar proveedor externo' : 'Registrar proveedor externo'"
        :eyebrow="fixedDepartment ? 'SALIDAS' : 'DIRECTORIO COMERCIAL'"
        :message="editor.message.value"
        :is-submitting="editor.isSubmitting.value"
        :is-conflicted="editor.isConflicted.value"
        :is-submit-disabled="!!fixedDepartment && !values.name.trim()"
        :submit-label="provider ? 'Actualizar' : 'Guardar'"
        :max-width="520"
        @submit="submit"
        @close="emit('close')"
        @reload="emit('reload')"
    >
        <VTextField
            label="Nombre"
            :maxlength="maxLength"
            :model-value="values.name"
            :error-messages="errors.name"
            :disabled="editor.isDisabled()"
            @update:model-value="editor.update('name', $event ?? '')"
        />
        <RemoteSelect
            label="Área"
            :model-value="values.departmentId"
            :state="departments.state.value"
            :error="errors.departmentId"
            :initial-option="initialDepartment"
            :is-disabled="!!fixedDepartment || editor.isDisabled()"
            @update:model-value="editor.update('departmentId', $event)"
            @search="departments.updateSearch"
            @retry="departments.retry"
            @more="departments.loadMore"
        />
        <VCheckbox
            v-if="provider"
            label="Activo"
            :model-value="values.isActive"
            :disabled="editor.isDisabled()"
            @update:model-value="editor.update('isActive', $event === true)"
        />
    </RecordEditorDialog>
</template>
