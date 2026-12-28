<script setup lang="ts">
import { VAlert } from 'vuetify/components/VAlert';
import { VBtn } from 'vuetify/components/VBtn';
import { useRecordSave } from '../composables/useRecordSave.js';
import type { DocumentWriteRecovery } from '../composables/useDocumentWriteRecovery.js';

type RecoveryResult = Awaited<ReturnType<DocumentWriteRecovery['recover']>>;

defineProps<{ recovery: DocumentWriteRecovery }>();
const emit = defineEmits<{
    saved: [confirmation: RecoveryResult];
    denied: [status: number];
}>();

const { execute, isSubmitting, message } = useRecordSave({
    fields: [],
    setErrors: () => {},
    onSaved: (result: RecoveryResult) => emit('saved', result),
    onDenied: (status) => emit('denied', status),
});
</script>

<template>
    <VAlert
        v-if="message || (recovery.pending.value && !recovery.isSending.value) || isSubmitting"
        class="mb-4"
        type="warning"
        variant="tonal"
    >
        {{ message || 'Hay un guardado pendiente de confirmación.' }}
        <template
            v-if="recovery.pending.value"
            #append
        >
            <VBtn
                variant="text"
                :loading="isSubmitting"
                @click="execute(recovery.recover)"
            >
                Recuperar guardado
            </VBtn>
        </template>
    </VAlert>
</template>
