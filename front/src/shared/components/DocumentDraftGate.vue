<script setup lang="ts">
import { computed } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { VAlert } from 'vuetify/components/VAlert';
import EditorDialog from './EditorDialog.vue';
import { useDocumentDraft } from '../composables/useDocumentDraft.js';

const props = withDefaults(
    defineProps<{
        userId?: string;
        path: string;
        scope?: string;
        revision?: string;
        pendingWrite: boolean;
        eyebrow: string;
    }>(),
    { userId: undefined, scope: undefined, revision: '' },
);
const emit = defineEmits<{ close: [] }>();
const draft = useDocumentDraft({
    userId: () => props.userId,
    path: props.path,
    scope: props.scope,
    revision: props.revision,
});
const { offered, problem } = draft;
const blocked = !!props.scope && props.pendingWrite;
const mustRecover = computed(() => blocked || (!!offered.value && props.pendingWrite));
</script>

<template>
    <EditorDialog
        v-if="mustRecover || offered"
        :title="mustRecover ? 'Guardado pendiente' : 'Borrador guardado'"
        :eyebrow="eyebrow"
        :is-submitting="false"
        :show-submit="false"
        :max-width="520"
        @close="emit('close')"
    >
        <p v-if="mustRecover">
            Cierra este formulario y selecciona Recuperar guardado en el listado.
        </p>
        <p v-else-if="offered?.revision !== revision">
            El documento cambió desde que se guardó el borrador. Descártalo para abrir la versión
            actual.
        </p>
        <p v-else>Hay una captura pendiente para este formulario.</p>
        <VAlert
            v-if="problem"
            type="warning"
            variant="tonal"
        >
            {{ problem }}
        </VAlert>
        <template
            v-if="!mustRecover"
            #actions
        >
            <VBtn
                type="button"
                variant="text"
                @click="draft.discard"
            >
                Descartar borrador
            </VBtn>
            <VBtn
                v-if="offered?.revision === revision"
                type="button"
                variant="flat"
                color="primary"
                @click="draft.resume"
            >
                Continuar borrador
            </VBtn>
        </template>
    </EditorDialog>
    <slot
        v-else
        :draft="draft"
    />
</template>
