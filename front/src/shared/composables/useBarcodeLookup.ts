import { computed, ref } from 'vue';
import { ApiError } from '../http/apiError.js';
import type { PageResult } from '../http/pageRequest.js';
import type { LookupItem } from '../lookup.js';
import { isRecord } from '../utils/isRecord.js';
import { useDocumentRead } from './useDocumentRead.js';
import { useRemoteLookup } from './useRemoteLookup.js';

const isBarcodeText = (value: string) => /^[\x20-\x7e]+$/.test(value);

const getLookupSku = (item?: LookupItem) => {
    const data = item?.data;
    const override = Array.isArray(data?.skuOverrides)
        ? data.skuOverrides.filter(isRecord).find((entry) => entry.isCurrent === true)
        : undefined;
    const sku = override?.code ?? data?.internalSku;
    return typeof sku === 'string' ? sku : '';
};

const overrideCodes = (list: unknown) =>
    Array.isArray(list) ? list.filter(isRecord).map((entry) => entry.code) : [];

const getMatchingCode = (item: LookupItem, search: string) => {
    if (!search) return getLookupSku(item);

    const { sku, internalSku, supplierMaterials, supplierBarcodes, material } = item.data;
    const offers = Array.isArray(supplierMaterials) ? supplierMaterials.filter(isRecord) : [];
    const aliases = Array.isArray(supplierBarcodes) ? supplierBarcodes.filter(isRecord) : [];
    const prefix = search.toUpperCase();
    const codes = [
        ...overrideCodes(item.data.skuOverrides),
        internalSku,
        ...offers.flatMap((offer) => overrideCodes(offer.skuOverrides)),
        ...overrideCodes(isRecord(material) ? material.skuOverrides : undefined),
        ...offers.map((offer) => offer.internalSku),
        isRecord(material) ? material.internalSku : undefined,
        ...aliases.map((alias) => alias.code),
        ...offers.map((offer) => offer.sku),
        sku,
    ].filter((code): code is string => typeof code === 'string');
    return codes.find((code) => code.toUpperCase().startsWith(prefix)) ?? getLookupSku(item);
};

const barcodeOption = (item: LookupItem, code: string): LookupItem => ({
    ...item,
    id: JSON.stringify([item.id, code]),
    title: code,
    subtitle: [item.title, item.subtitle].filter(Boolean).join(' · '),
});

export const useBarcodeLookup = (options: {
    request: (
        barcode: string | undefined,
        page: number,
        prefix: boolean,
        signal: AbortSignal,
        search?: string,
    ) => Promise<PageResult<LookupItem>>;
    selected: () => LookupItem | undefined;
    enabled: () => boolean;
    supplier?: () => string;
    onFound: (item: LookupItem) => void;
    onDenied: (status: number) => void;
}) => {
    const scanned = ref<{ id: string; code: string }>();
    const emptyPage = { data: [], recordsTotal: 0, recordsFiltered: 0 };
    const suggestions = useRemoteLookup(
        (search, page, signal) => {
            const code = search.trim();
            if (!code) return options.request(undefined, page, false, signal);

            if (code.length < 2 || code.length > 200) return Promise.resolve(emptyPage);

            return options.request(
                isBarcodeText(code) ? code : undefined,
                page,
                true,
                signal,
                code,
            );
        },
        computed(options.enabled),
        { dependency: options.supplier && computed(options.supplier) },
    );
    const lookup = useDocumentRead({
        request: async (code, signal) => {
            const { data, recordsFiltered } = isBarcodeText(code)
                ? await options.request(code, 1, false, signal)
                : emptyPage;
            const [item] = data;
            if (recordsFiltered > 1 || data.length > 1)
                throw new Error(
                    'El código coincide con varias opciones. Selecciona una de la lista.',
                );

            if (item?.isDisabled)
                throw new Error('El artículo de ese código no está disponible en esta operación.');

            return { item };
        },
        errorMessage: 'No se pudo buscar el código.',
        onError: (cause) => {
            if (cause instanceof ApiError && [401, 403].includes(cause.status))
                options.onDenied(cause.status);
        },
    });
    const unknownCode = ref('');
    const selectedCode = computed(() => {
        const item = options.selected();
        return item && scanned.value?.id === item.id ? scanned.value.code : getLookupSku(item);
    });
    const option = computed(() => {
        const item = options.selected();
        return item && barcodeOption(item, selectedCode.value);
    });
    const matches = computed(() =>
        suggestions.items.value.map((item) => ({
            item,
            option: barcodeOption(item, getMatchingCode(item, suggestions.search.value.trim())),
        })),
    );
    const state = computed(() => ({
        ...suggestions.state.value,
        isLoading: suggestions.isLoading.value || lookup.isReading.value,
        items: matches.value.map((match) => match.option),
    }));

    const reset = () => {
        lookup.close();
        unknownCode.value = '';
    };

    const choose = (item: LookupItem, code: string) => {
        reset();
        scanned.value = { id: item.id, code };
        options.onFound(item);
    };

    const select = (id: string, onClear: () => void) => {
        if (!id) {
            scanned.value = undefined;
            reset();
            onClear();
            return;
        }

        const found = matches.value.find((match) => match.option.id === id);
        if (found && !found.item.isDisabled) choose(found.item, found.option.title);
    };

    const submit = async (code: string) => {
        if (!options.enabled()) return;

        unknownCode.value = '';
        suggestions.clear();
        const found = await lookup.load(code);
        if (!found) return;

        if (found.item) choose(found.item, code);
        else unknownCode.value = code;
    };

    return {
        submit,
        choose,
        select,
        selectedCode,
        isReading: lookup.isReading,
        usedCode: computed(() => !!scanned.value && scanned.value.id === options.selected()?.id),
        option,
        state,
        error: lookup.readError,
        unknownCode,
        search: (value: string) => {
            reset();
            suggestions.updateSearch(value);
        },
        more: suggestions.loadMore,
        retry: suggestions.retry,
        fromName: () => {
            scanned.value = undefined;
            reset();
        },
    };
};
