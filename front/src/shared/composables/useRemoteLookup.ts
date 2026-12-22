import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Ref } from 'vue';
import type { PageResult } from '../http/pageRequest.js';
import { LOOKUP_SEARCH_DELAY_MS } from '../lookup.js';
import type { LookupItem, LookupState } from '../lookup.js';
import { isReadRetryable } from '../http/readFailure.js';

export const useRemoteLookup = (
    request: (search: string, page: number, signal: AbortSignal) => Promise<PageResult<LookupItem>>,
    isEnabled: Ref<boolean>,
    options: { dependency?: Ref<string>; preload?: boolean } = {},
) => {
    const items = ref<LookupItem[]>([]);
    const isLoading = ref(false);
    const error = ref('');
    const search = ref('');
    const page = ref(1);
    const hasMore = ref(false);
    const canRetry = ref(false);
    let recordsRead = 0;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let sequence = 0;
    let requestedPage = 1;
    let isDisposed = false;
    let hasRequested = false;

    const resetOptions = () => {
        items.value = [];
        recordsRead = 0;
        hasMore.value = false;
        error.value = '';
        canRetry.value = false;
        page.value = 1;
        requestedPage = 1;
    };

    const load = async (nextPage = 1) => {
        if (isDisposed) return;

        clearTimeout(timer);
        const requestId = ++sequence;
        requestedPage = nextPage;
        controller?.abort();

        if (!isEnabled.value) {
            resetOptions();
            isLoading.value = false;
            return;
        }

        const requestController = new AbortController();
        hasRequested = true;
        controller = requestController;
        isLoading.value = true;
        error.value = '';
        canRetry.value = false;

        try {
            const result = await request(search.value, nextPage, requestController.signal);
            if (requestId !== sequence) return;

            const previous = nextPage === 1 ? [] : items.value;
            const seen = new Set(previous.map((item) => item.id));
            const additions = result.data.filter((item) => {
                if (seen.has(item.id)) return false;

                seen.add(item.id);
                return true;
            });
            items.value = [...previous, ...additions];
            recordsRead = (nextPage === 1 ? 0 : recordsRead) + result.data.length;
            page.value = nextPage;
            // El avance depende de las filas recibidas, aunque se repitan IDs.
            // Una página vacía termina la carga incluso si el conteo quedó desactualizado.
            hasMore.value = result.data.length > 0 && recordsRead < result.recordsFiltered;
        } catch (cause) {
            if (requestId === sequence && !requestController.signal.aborted) {
                error.value =
                    cause instanceof Error ? cause.message : 'No se pudo cargar el catálogo.';
                canRetry.value = isReadRetryable(cause);
            }
        } finally {
            if (requestId === sequence) isLoading.value = false;
        }
    };

    const refreshLoaded = async () => {
        if (isDisposed || !isEnabled.value) return;

        clearTimeout(timer);
        const requestId = ++sequence;
        controller?.abort();
        const requestController = new AbortController();
        controller = requestController;
        isLoading.value = true;
        error.value = '';
        canRetry.value = false;

        const loadedPages = Math.max(page.value, 1);
        const refreshedItems = new Map<string, LookupItem>();
        let recordsReadNow = 0;
        let lastResult: PageResult<LookupItem> | undefined;
        let pagesRead = 0;

        try {
            for (let nextPage = 1; nextPage <= loadedPages; nextPage += 1) {
                const result = await request(search.value, nextPage, requestController.signal);
                if (requestId !== sequence) return;

                lastResult = result;
                pagesRead = nextPage;
                recordsReadNow += result.data.length;
                for (const item of result.data) refreshedItems.set(item.id, item);

                if (result.data.length === 0 || recordsReadNow >= result.recordsFiltered) break;
            }

            if (requestId !== sequence) return;

            items.value = [...refreshedItems.values()];
            recordsRead = recordsReadNow;
            page.value = pagesRead;
            hasMore.value = Boolean(
                lastResult &&
                lastResult.data.length > 0 &&
                recordsReadNow < lastResult.recordsFiltered,
            );
            hasRequested = true;
        } catch (cause) {
            if (requestId === sequence && !requestController.signal.aborted) {
                error.value =
                    cause instanceof Error ? cause.message : 'No se pudo cargar el catálogo.';
                // El siguiente refresco automático volverá a intentar todas las páginas cargadas.
                canRetry.value = false;
            }
        } finally {
            if (requestId === sequence) isLoading.value = false;
        }
    };

    const cancel = () => {
        ++sequence;
        clearTimeout(timer);
        controller?.abort();
        isLoading.value = false;
    };

    const clear = () => {
        cancel();
        hasRequested = false;
        search.value = '';
        resetOptions();
    };

    watch(
        [isEnabled, ...(options.dependency ? [options.dependency] : [])],
        () => {
            clear();
            if (options.preload) void load();
        },
        { immediate: true },
    );

    const updateSearch = (value: string) => {
        if (isDisposed || !isEnabled.value) return;

        if (value === search.value) {
            if (!hasRequested && !isLoading.value) void load();

            return;
        }

        search.value = value;
        resetOptions();
        isLoading.value = isEnabled.value;
        clearTimeout(timer);
        // Invalidar inmediatamente, incluso durante el debounce.
        ++sequence;
        controller?.abort();
        timer = setTimeout(() => {
            void load();
        }, LOOKUP_SEARCH_DELAY_MS);
    };

    onBeforeUnmount(() => {
        isDisposed = true;
        cancel();
    });
    const state = computed<LookupState>(() => ({
        items: items.value,
        isLoading: isLoading.value,
        error: error.value,
        hasMore: hasMore.value,
        canRetry: canRetry.value,
    }));
    return {
        state,
        items,
        isLoading,
        error,
        search,
        hasMore,
        updateSearch,
        clear,
        refresh: (value = search.value) => {
            if (isDisposed) return;

            if (value !== search.value) {
                search.value = value;
                resetOptions();
            }

            return load(1);
        },
        refreshLoaded,
        loadMore: () => {
            if (!isLoading.value && !error.value && hasMore.value) return load(page.value + 1);
        },
        retry: () => {
            if (canRetry.value) return load(requestedPage);
        },
    };
};
