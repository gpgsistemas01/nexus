<script setup lang="ts">
import { getReadOnlyFieldProps } from '../../../shared/ui/readOnlyField.js';
import { VTextField } from 'vuetify/components/VTextField';
import RecordEditorDialog from '../../../shared/components/RecordEditorDialog.vue';
import RemoteSelect from '../../../shared/components/RemoteSelect.vue';
import OrganizationFields from '../../../shared/components/OrganizationFields.vue';
import type {
    LookupState,
    OrganizationState,
    OrganizationResource,
} from '../../../shared/lookup.js';
import type { UserValues, UserField, IdentityEntry } from '../identity.js';

defineProps<{
    action: 'create' | 'edit' | 'password';
    title: string;
    values: UserValues;
    errors: Partial<Record<UserField, string>>;
    options: OrganizationState;
    personOptions: LookupState;
    canChoosePerson: boolean;
    row?: IdentityEntry;
    message: string;
    isSubmitting: boolean;
    isConflicted: boolean;
}>();
const emit = defineEmits<{
    update: [field: UserField, value: string];
    blur: [field: UserField];
    submit: [];
    close: [];
    reload: [];
    search: [resource: OrganizationResource, value: string];
    more: [resource: OrganizationResource];
    retry: [resource: OrganizationResource];
    searchPerson: [value: string];
    morePersons: [];
    retryPersons: [];
}>();
</script>

<template>
    <RecordEditorDialog
        :title="title"
        eyebrow="IDENTIDAD Y ACCESO"
        :message="message"
        :is-submitting="isSubmitting"
        :is-conflicted="isConflicted"
        :submit-label="
            action === 'password'
                ? 'Actualizar contraseña'
                : action === 'edit'
                  ? 'Actualizar'
                  : 'Guardar'
        "
        @close="emit('close')"
        @submit="emit('submit')"
        @reload="emit('reload')"
    >
        <RemoteSelect
            v-if="action !== 'password'"
            label="Persona vinculada"
            :model-value="values.personId"
            :state="personOptions"
            :error="errors.personId"
            :is-disabled="!canChoosePerson || isSubmitting || isConflicted"
            :initial-option="
                row?.personId && row.personName
                    ? { id: row.personId, title: row.personName, data: {} }
                    : undefined
            "
            :hint="!canChoosePerson ? 'Tu cuenta no puede consultar personas.' : ''"
            @update:model-value="emit('update', 'personId', $event)"
            @blur="emit('blur', 'personId')"
            @search="emit('searchPerson', $event)"
            @more="emit('morePersons')"
            @retry="emit('retryPersons')"
        />
        <VTextField
            v-else-if="row?.personName"
            label="Persona vinculada"
            :model-value="row.personName"
            v-bind="getReadOnlyFieldProps(true)"
        />
        <VTextField
            label="Usuario"
            name="name"
            autocomplete="off"
            :model-value="values.name"
            :error-messages="errors.name"
            v-bind="getReadOnlyFieldProps(action === 'password')"
            :disabled="isSubmitting || isConflicted"
            @update:model-value="emit('update', 'name', $event ?? '')"
            @blur="emit('blur', 'name')"
        />
        <VTextField
            v-if="action !== 'edit'"
            label="Contraseña"
            name="password"
            type="password"
            autocomplete="new-password"
            :model-value="values.password"
            :error-messages="errors.password"
            :disabled="isSubmitting || isConflicted"
            @update:model-value="emit('update', 'password', $event ?? '')"
            @blur="emit('blur', 'password')"
        />
        <OrganizationFields
            v-if="action !== 'password'"
            :department-id="values.departmentId"
            :role-id="values.roleId"
            :options="options"
            :errors="errors"
            :is-disabled="isSubmitting || isConflicted"
            :initial-department="
                row?.departmentId
                    ? { id: row.departmentId, title: row.departmentName, data: {} }
                    : undefined
            "
            :initial-role="
                row?.roleId ? { id: row.roleId, title: row.roleName, data: {} } : undefined
            "
            @update="(field, value) => emit('update', field, value)"
            @blur="emit('blur', $event)"
            @search="(resource, value) => emit('search', resource, value)"
            @more="emit('more', $event)"
            @retry="emit('retry', $event)"
        />
    </RecordEditorDialog>
</template>
