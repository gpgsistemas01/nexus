<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue';
import { VBtn } from 'vuetify/components/VBtn';
import { VTextField } from 'vuetify/components/VTextField';

const props = defineProps<{ isReading: boolean; error: string }>();
const emit = defineEmits<{ submit: [code: string]; reset: [] }>();
const isOpen = ref(false);
const code = ref('');
const field = useTemplateRef<InstanceType<typeof VTextField>>('field');
watch(code, () => emit('reset'), { flush: 'sync' });

const focus = () => {
    if (!isOpen.value || !field.value) return false;

    field.value.focus();
    return true;
};

const clear = () => {
    code.value = '';
};

defineExpose({ focus, clear });

const toggle = async () => {
    isOpen.value = !isOpen.value;
    emit('reset');
    clear();
    await nextTick();
    focus();
};

const submit = () => {
    if (code.value.trim() && !props.isReading) emit('submit', code.value.trim());
};
</script>

<template>
    <VBtn
        density="compact"
        size="small"
        variant="text"
        :aria-expanded="isOpen"
        @click="toggle"
    >
        {{ isOpen ? 'Cerrar escáner' : 'Escanear código' }}
    </VBtn>
    <div
        v-if="isOpen"
        class="barcode-input"
    >
        <VTextField
            ref="field"
            v-model="code"
            label="Código de barras"
            maxlength="200"
            :error-messages="error"
            :loading="isReading"
            autocomplete="off"
            @keydown.enter.stop.prevent="submit"
        />
        <VBtn
            density="compact"
            size="small"
            variant="outlined"
            :disabled="!code.trim() || isReading"
            @click="submit"
        >
            Buscar código
        </VBtn>
    </div>
</template>

<style scoped>
.barcode-input {
    display: grid;
    gap: 0.375rem;
}
</style>
