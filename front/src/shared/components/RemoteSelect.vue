<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components/VAutocomplete';
import { VBtn } from 'vuetify/components/VBtn';
import { VListItem } from 'vuetify/components/VList';
import { VProgressCircular } from 'vuetify/components/VProgressCircular';
import { Intersect as vIntersect } from 'vuetify/directives/intersect';
import { computed, ref, toRef, useSlots, useTemplateRef, watch } from 'vue';
import { useSelectedOption } from '../composables/useSelectedOption.js';
import type { LookupItem, LookupState } from '../lookup.js';

const props = withDefaults(
    defineProps<{
        label: string;
        modelValue: string;
        state?: LookupState;
        error?: string;
        isDisabled?: boolean;
        hint?: string;
        initialOption?: LookupItem;
        createLabel?: string;
        createNameKey?: (value: string) => string;
        allowCreateWithoutSearch?: boolean;
        selectedTitle?: string;
        resolveOnEnter?: boolean;
    }>(),
    {
        state: () => ({ items: [], isLoading: false, error: '', hasMore: false }),
        error: undefined,
        hint: undefined,
        initialOption: undefined,
        createLabel: undefined,
        createNameKey: undefined,
        selectedTitle: undefined,
    },
);
const emit = defineEmits<{
    'update:modelValue': [value: string];
    search: [value: string, opened?: boolean];
    resolve: [value: string];
    menu: [isOpen: boolean];
    more: [];
    retry: [];
    blur: [];
    create: [search: string];
}>();
defineSlots<{
    item(props: { props: Record<string, unknown>; item: LookupItem }): unknown;
}>();
const slots = useSlots();
const menuProps = computed(() => ({
    maxHeight: 280,
    ...((slots.item || props.resolveOnEnter) && {
        minWidth: 'min(34rem, calc(100vw - 24px))',
        maxWidth: 'calc(100vw - 24px)',
    }),
}));
const isMenuOpen = ref(false);
const autocomplete = useTemplateRef<{ focus: () => void }>('autocomplete');
defineExpose({ focus: () => autocomplete.value?.focus() });
const search = ref('');
const createButton = ref<{ $el: HTMLElement }>();
let pendingCreateSearch: string | undefined;
const currentItem = useSelectedOption(
    toRef(() => props.state.items),
    () => props.modelValue,
    () => props.initialOption,
);

const asLookupItem = (value: unknown) => value as LookupItem;

const visibleItems = computed(() =>
    currentItem.value && !props.state.items.some((item) => item.id === currentItem.value!.id)
        ? [{ ...currentItem.value, subtitle: undefined }, ...props.state.items]
        : props.state.items,
);
const searchTerm = computed(() =>
    search.value === currentItem.value?.title ? '' : search.value.trim(),
);
const canRequestCreation = computed(
    () =>
        !!props.createLabel &&
        (!!searchTerm.value || props.allowCreateWithoutSearch) &&
        !props.isDisabled,
);
const canCreate = computed(() => {
    if (!canRequestCreation.value || props.state.isLoading || props.state.error) return false;

    const createNameKey =
        props.createNameKey ?? ((value: string) => value.trim().toLocaleLowerCase());
    const termKey = createNameKey(searchTerm.value);
    return !visibleItems.value.some((item) => createNameKey(item.title) === termKey);
});
const inputHint = computed(() => {
    if (props.hint) return props.hint;

    if (canCreate.value && isMenuOpen.value && searchTerm.value)
        return 'Presiona Enter para abrir el registro.';

    return props.createLabel && !props.allowCreateWithoutSearch
        ? 'Escribe el nombre para buscar o registrar.'
        : undefined;
});

const createRecord = () => {
    if (!canCreate.value) return;

    pendingCreateSearch = undefined;
    isMenuOpen.value = false;
    emit('create', searchTerm.value);
};

const onInputKeydown = (event: KeyboardEvent) => {
    if (!(event.target instanceof HTMLInputElement) || event.isComposing) return;

    if (event.key === 'Enter' && props.resolveOnEnter && search.value.trim() && !props.isDisabled) {
        event.preventDefault();
        event.stopPropagation();
        isMenuOpen.value = false;
        emit('resolve', search.value.trim());
        return;
    }

    if (!isMenuOpen.value) return;

    if (event.key === 'Enter' && ((canCreate.value && searchTerm.value) || props.state.isLoading)) {
        event.preventDefault();
        event.stopPropagation();
        if (canCreate.value) createRecord();
        else if (canRequestCreation.value && searchTerm.value) pendingCreateSearch = search.value;
    } else if (
        event.key === 'ArrowDown' &&
        canCreate.value &&
        !visibleItems.value.some((item) => !item.isDisabled)
    ) {
        event.preventDefault();
        event.stopPropagation();
        createButton.value?.$el.focus();
    }
};

watch(
    () => props.state.isLoading,
    (isLoading) => {
        if (isLoading || pendingCreateSearch === undefined) return;

        const confirmedSearch = pendingCreateSearch;
        pendingCreateSearch = undefined;
        if (isMenuOpen.value && search.value === confirmedSearch) createRecord();
    },
);

const updateValue = (value: string | null) => {
    currentItem.value = visibleItems.value.find((item) => item.id === value);
    emit('update:modelValue', value ?? '');
};

const searchOptions = (value: string) => {
    if (value !== search.value) pendingCreateSearch = undefined;

    search.value = value;
    if (isMenuOpen.value && value !== currentItem.value?.title) emit('search', value);
};

const updateMenu = (isOpen: boolean) => {
    if (!isOpen) pendingCreateSearch = undefined;

    isMenuOpen.value = isOpen;
    emit('menu', isOpen);
    if (isOpen && !props.isDisabled)
        emit('search', search.value === currentItem.value?.title ? '' : search.value, true);
};

const loadWhenVisible = (isVisible: boolean) => {
    if (
        isVisible &&
        isMenuOpen.value &&
        props.state.hasMore &&
        !props.state.isLoading &&
        !props.state.error &&
        !props.isDisabled
    )
        emit('more');
};
</script>

<template>
    <VAutocomplete
        ref="autocomplete"
        class="remote-select"
        :class="{ 'remote-select--selected': currentItem && search === currentItem.title }"
        :menu="isMenuOpen"
        :search="search"
        :label="label"
        :model-value="modelValue || null"
        :items="visibleItems"
        item-title="title"
        item-value="id"
        :item-props="
            (item) => ({
                disabled: item.isDisabled === true,
                'aria-disabled': item.isDisabled || undefined,
                subtitle: item.subtitle,
            })
        "
        :loading="state.isLoading"
        :disabled="isDisabled"
        :hint="inputHint"
        :persistent-hint="!!hint && isDisabled"
        :error-messages="error || state.error"
        :aria-label="label"
        :aria-invalid="!!error || !!state.error"
        :menu-props="menuProps"
        variant="outlined"
        density="compact"
        no-filter
        clearable
        no-data-text="No hay resultados. Escribe para buscar."
        @keydown.capture="onInputKeydown"
        @keydown.enter.stop
        @update:model-value="updateValue"
        @update:search="searchOptions($event ?? '')"
        @update:menu="updateMenu"
        @blur="emit('blur')"
    >
        <template
            v-if="selectedTitle"
            #selection
        >
            <span class="selected-option">
                {{ selectedTitle }}
            </span>
        </template>
        <template #item="{ props: itemProps, internalItem }">
            <slot
                name="item"
                :props="itemProps"
                :item="asLookupItem(internalItem.raw)"
            >
                <VListItem v-bind="itemProps" />
            </slot>
        </template>
        <template #no-data>
            <div
                class="catalog-status"
                role="status"
            >
                <span>
                    {{
                        state.isLoading
                            ? 'Cargando opciones…'
                            : state.error
                              ? 'No se pudo cargar el catálogo.'
                              : 'No hay resultados.'
                    }}
                </span>
            </div>
        </template>
        <template #append-item>
            <VBtn
                v-if="canCreate"
                ref="createButton"
                variant="tonal"
                size="small"
                block
                prepend-icon="$plus"
                class="create-option"
                @click.stop="createRecord"
                @keydown.enter.stop
            >
                {{ searchTerm ? `${createLabel} «${searchTerm}»` : createLabel }}
            </VBtn>
            <div
                v-if="state.error && state.canRetry !== false"
                class="catalog-status"
            >
                <VBtn
                    variant="text"
                    @click.stop="emit('retry')"
                >
                    Reintentar catálogo
                </VBtn>
            </div>
            <div
                v-else-if="state.hasMore && !state.error"
                :key="state.items.length"
                v-intersect="loadWhenVisible"
                class="catalog-status"
                role="status"
            >
                <VProgressCircular
                    v-if="state.isLoading"
                    indeterminate
                    size="18"
                    width="2"
                />
                <span v-else>Desplázate para cargar más opciones</span>
            </div>
        </template>
    </VAutocomplete>
</template>

<style scoped>
.remote-select :deep(.v-autocomplete__selection) {
    height: auto;
    min-width: 0;
}
.selected-option,
.remote-select :deep(.v-autocomplete__selection-text) {
    min-width: 0;
    white-space: normal;
    overflow-wrap: anywhere;
    overflow: visible;
}
.remote-select--selected:not(.v-autocomplete--selection-slot)
    :deep(.v-field--focused .v-autocomplete__selection) {
    opacity: 1;
}
.remote-select--selected:not(.v-autocomplete--selection-slot) :deep(.v-field--focused input) {
    color: transparent;
    caret-color: rgb(var(--v-theme-on-surface));
}
.catalog-status {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem;
    color: #54705f;
    font-size: 0.8rem;
}
.create-option {
    height: auto;
    min-height: 36px;
    padding-block: 0.5rem;
}
.create-option :deep(.v-btn__content) {
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
}
</style>
