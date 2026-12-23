<script setup lang="ts">
import { useTemplateRef } from 'vue';
import RemoteSelect from './RemoteSelect.vue';
import type { LookupItem, LookupState } from '../lookup.js';

defineProps<{
    option?: LookupItem;
    state: LookupState;
    error: string;
    isDisabled: boolean;
}>();
const emit = defineEmits<{
    select: [id: string];
    search: [value: string];
    resolve: [code: string];
    more: [];
    retry: [];
}>();
const select = useTemplateRef<InstanceType<typeof RemoteSelect>>('select');
defineExpose({ focus: () => select.value?.focus() });
</script>

<template>
    <RemoteSelect
        ref="select"
        label="SKU / Código"
        :model-value="option?.id ?? ''"
        :initial-option="option"
        :state="state"
        :error="error"
        :is-disabled="isDisabled"
        hint="Elige por nombre o escanea el código."
        resolve-on-enter
        @update:model-value="emit('select', $event)"
        @resolve="emit('resolve', $event)"
        @search="emit('search', $event)"
        @more="emit('more')"
        @retry="emit('retry')"
    />
</template>
