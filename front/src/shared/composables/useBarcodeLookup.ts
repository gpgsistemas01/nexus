import { ApiError } from '../http/apiError.js';
import type { LookupItem } from '../lookup.js';
import { useDocumentRead } from './useDocumentRead.js';

export const useBarcodeLookup = (options: {
    request: (code: string, signal: AbortSignal) => Promise<{ data: LookupItem[] }>;
    onFound: (item: LookupItem) => void;
    onDenied: (status: number) => void;
}) => {
    const lookup = useDocumentRead({
        request: async (code, signal) => {
            const { data } = await options.request(code, signal);
            const [item] = data;
            if (!item || item.isDisabled)
                throw new Error('No hay un artículo disponible con ese código en esta operación.');

            if (data.length !== 1)
                throw new Error(
                    'El código coincide con varias opciones. Usa el SKU específico del libro.',
                );

            return item;
        },
        errorMessage: 'No se pudo buscar el código de barras.',
        onError: (cause) => {
            if (cause instanceof ApiError && [401, 403].includes(cause.status))
                options.onDenied(cause.status);
        },
    });

    const submit = async (code: string) => {
        if (lookup.isReading.value) return;

        const found = await lookup.load(code);
        if (found) options.onFound(found);
    };

    return { submit, clear: lookup.close, isReading: lookup.isReading, error: lookup.readError };
};
