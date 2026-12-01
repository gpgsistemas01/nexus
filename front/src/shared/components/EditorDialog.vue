<script setup lang="ts">
import { nextTick, useId, useTemplateRef, watch } from 'vue';
import { useDisplay } from 'vuetify';
import { VDialog } from 'vuetify/components/VDialog';
import { VCard, VCardTitle, VCardText, VCardActions } from 'vuetify/components/VCard';
import { VBtn } from 'vuetify/components/VBtn';
import { VDefaultsProvider } from 'vuetify/components/VDefaultsProvider';
import { controlDefaults } from '../ui/controlDefaults.js';
import FormErrorDialog from './FormErrorDialog.vue';

const props = withDefaults(
    defineProps<{
        title: string;
        eyebrow?: string;
        context?: string;
        maxWidth?: number;
        isSubmitting: boolean;
        isSubmitDisabled?: boolean;
        submitLabel?: string;
        note?: string;
        showSubmit?: boolean;
        closeLabel?: string;
        retainFocus?: boolean;
        message?: string;
    }>(),
    {
        eyebrow: 'ALMACÉN',
        context: '',
        maxWidth: 1080,
        submitLabel: 'Guardar',
        note: '',
        showSubmit: true,
        closeLabel: 'Cerrar',
        retainFocus: true,
        message: '',
    },
);
const emit = defineEmits<{ close: []; submit: [] }>();
const { smAndDown } = useDisplay();
const formId = useId();
const titleId = useId();
const formElement = useTemplateRef<HTMLFormElement>('formElement');
let submitted = false;

const focusValidationError = () => {
    if (!submitted || props.isSubmitting || props.message) return;

    submitted = false;
    const invalid = Array.from(
        formElement.value?.querySelectorAll<HTMLElement>(
            '.v-input--error, [aria-invalid="true"], [data-field-error]',
        ) ?? [],
    ).find((element) => element.getClientRects().length && !element.closest('[data-form-draft]'));
    if (!invalid) return;

    invalid.scrollIntoView({ block: 'center', inline: 'nearest' });
    const focusable =
        'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex="-1"]';
    const target = invalid.matches(focusable)
        ? invalid
        : invalid.querySelector<HTMLElement>(focusable);
    target?.focus({ preventScroll: true });
};

const submitForm = async () => {
    submitted = true;
    emit('submit');
    await nextTick();
    focusValidationError();
};

watch(() => props.isSubmitting, focusValidationError, { flush: 'post' });
</script>

<template>
    <VDialog
        :model-value="true"
        :max-width="maxWidth"
        :fullscreen="smAndDown"
        scrollable
        :persistent="isSubmitting"
        :retain-focus="retainFocus"
        @update:model-value="!$event && emit('close')"
    >
        <VDefaultsProvider :defaults="controlDefaults">
            <VCard
                class="editor-dialog"
                role="dialog"
                aria-modal="true"
                :aria-labelledby="titleId"
            >
                <VCardTitle class="editor-title">
                    <div>
                        <p>{{ eyebrow }}</p>
                        <h2 :id="titleId">{{ title }}</h2>
                    </div>
                    <VBtn
                        icon="$close"
                        variant="text"
                        aria-label="Cerrar formulario"
                        :disabled="isSubmitting"
                        @click="emit('close')"
                    />
                </VCardTitle>
                <VCardText class="editor-body">
                    <p
                        v-if="context"
                        class="editor-context"
                    >
                        {{ context }}
                    </p>
                    <form
                        :id="formId"
                        ref="formElement"
                        novalidate
                        :aria-busy="isSubmitting"
                        @submit.prevent="submitForm"
                    >
                        <slot :form-id="formId" />
                    </form>
                </VCardText>
                <VCardActions class="editor-actions">
                    <slot name="feedback" />
                    <span
                        v-if="note"
                        class="editor-note"
                    >
                        {{ note }}
                    </span>
                    <VBtn
                        :disabled="isSubmitting"
                        variant="outlined"
                        @click="emit('close')"
                    >
                        {{ closeLabel }}
                    </VBtn>
                    <slot name="actions" />
                    <VBtn
                        v-if="showSubmit"
                        :form="formId"
                        type="submit"
                        color="primary"
                        variant="flat"
                        :loading="isSubmitting"
                        :disabled="isSubmitting || isSubmitDisabled"
                    >
                        {{ submitLabel }}
                    </VBtn>
                </VCardActions>
            </VCard>
        </VDefaultsProvider>
        <FormErrorDialog
            :message="message"
            :is-submitting="isSubmitting"
        />
    </VDialog>
</template>

<style scoped>
.editor-dialog {
    --editor-inline-padding: 1.25rem;

    border-radius: 1rem;
    background: rgb(var(--v-theme-background));
    box-shadow: 0 1.25rem 3rem rgba(var(--v-theme-on-surface), 0.18);
}
.editor-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 1rem var(--editor-inline-padding);
    background: rgb(var(--v-theme-modal-header));
    border-bottom: 5px solid rgb(var(--v-theme-accent));
    color: white;
    white-space: normal;
}
.editor-title p {
    font-size: 0.65rem;
    letter-spacing: 0.16em;
    opacity: 0.85;
    margin-bottom: 0.25rem;
}
.editor-title h2 {
    font-size: clamp(1.25rem, 2vw, 1.6rem);
    font-weight: 800;
    line-height: 1.25;
}
.editor-body {
    padding: 1.25rem var(--editor-inline-padding) !important;
    background: linear-gradient(180deg, rgba(var(--v-theme-primary), 0.08), transparent 16rem);
}
.editor-context {
    margin-bottom: 1rem;
    font-size: 0.85rem;
    color: rgb(var(--v-theme-muted));
}
.editor-actions {
    padding: 1rem var(--editor-inline-padding);
    flex-wrap: wrap;
    gap: 0.75rem;
    background: rgb(var(--v-theme-surface));
    border-top: 1px solid rgba(var(--v-theme-primary), 0.15);
}
.editor-note {
    flex: 1 1 240px;
    color: rgb(var(--v-theme-muted));
    font-size: 0.75rem;
}
@media (max-width: 600px) {
    .editor-dialog {
        --editor-inline-padding: 1rem;
    }
    .editor-body {
        padding-block: 1rem !important;
    }
    .editor-note {
        flex-basis: 100%;
    }
}
</style>
