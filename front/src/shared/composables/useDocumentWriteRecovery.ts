import { computed, ref, watch } from 'vue';
import type { InjectionKey } from 'vue';
import { ApiError } from '../http/apiError.js';
import { requestDocumentWrite } from '../http/documentWrite.js';
import type { DocumentWrite } from '../http/documentWrite.js';
import { createUuid } from '../utils/createUuid.js';
import { isRecord } from '../utils/isRecord.js';

const RECOVERY_MESSAGE =
    'El guardado está pendiente de confirmación. Cierra el formulario y selecciona Recuperar guardado en el listado.';

const STORAGE_ERROR =
    'El navegador no permite conservar el envío. Habilita el almacenamiento de sesión antes de guardar.';

interface PendingWrite {
    operationId: string;
    request: DocumentWrite;
}

const validatePending = (value: unknown, path: string): value is PendingWrite => {
    if (!isRecord(value) || typeof value.operationId !== 'string' || !isRecord(value.request))
        return false;

    const request = value.request;
    return (
        typeof request.path === 'string' &&
        (request.path === path || request.path.startsWith(`${path}/`)) &&
        ['POST', 'PATCH'].includes(String(request.method)) &&
        typeof request.successCode === 'string' &&
        isRecord(request.payload)
    );
};

export const useDocumentWriteRecovery = (path: string, userId: () => string | undefined) => {
    const storageKey = computed(() =>
        userId() ? `nexus.document-write:${userId()}:${path}` : undefined,
    );
    const pending = ref(false);
    const isSending = ref(false);

    const read = (key: string): PendingWrite | undefined => {
        const stored = sessionStorage.getItem(key);
        if (!stored) return undefined;

        const capture: unknown = JSON.parse(stored);
        if (!validatePending(capture, path)) throw new Error(STORAGE_ERROR);

        return capture;
    };

    watch(
        storageKey,
        (key) => {
            try {
                pending.value = key !== undefined && read(key) !== undefined;
            } catch {
                pending.value = false;
            }
        },
        { immediate: true },
    );

    const send = async (
        capture: PendingWrite,
        key: string,
        signal: AbortSignal,
        replay: boolean,
    ) => {
        isSending.value = true;

        try {
            const result = await requestDocumentWrite(capture.request, signal, capture.operationId);
            sessionStorage.removeItem(key);
            if (storageKey.value === key) pending.value = false;

            return result;
        } catch (error) {
            if (error instanceof ApiError) {
                const rejected =
                    error.meta.operationRejected === true ||
                    (!replay &&
                        error.code !== 'OPERATION_KEY_CONFLICT' &&
                        [400, 401, 403, 404, 409, 422].includes(error.status));

                if (rejected) {
                    sessionStorage.removeItem(key);
                    if (storageKey.value === key) pending.value = false;

                    throw error;
                }

                if (
                    [401, 403, 429].includes(error.status) ||
                    error.code === 'OPERATION_KEY_CONFLICT'
                )
                    throw error;
            }

            throw new Error(
                replay
                    ? 'El resultado sigue pendiente. Puedes volver a recuperar el mismo guardado.'
                    : RECOVERY_MESSAGE,
                { cause: error },
            );
        } finally {
            isSending.value = false;
        }
    };

    const request = async (write: DocumentWrite, signal: AbortSignal) => {
        const key = storageKey.value;
        if (!key || signal.aborted)
            throw new Error('La sesión del guardado ya no está disponible.');

        if (isSending.value || pending.value) throw new Error(RECOVERY_MESSAGE);

        let capture: PendingWrite;

        try {
            const serialized = JSON.stringify({ operationId: createUuid(), request: write });
            sessionStorage.setItem(key, serialized);
            // Se envía la misma captura serializada que quedará disponible para recuperar.
            capture = JSON.parse(serialized) as PendingWrite;
        } catch (error) {
            throw new Error(STORAGE_ERROR, { cause: error });
        }

        pending.value = true;
        return send(capture, key, signal, false);
    };

    const recover = async (signal: AbortSignal) => {
        const key = storageKey.value;
        if (!key || isSending.value) throw new Error('Espera a que termine el envío actual.');

        const capture = read(key);
        if (!capture) throw new Error('El guardado pendiente ya no está disponible.');

        return send(capture, key, signal, true);
    };

    return { pending, isSending, request, recover };
};

export type DocumentWriteRecovery = ReturnType<typeof useDocumentWriteRecovery>;

export const documentWriteRequestKey: InjectionKey<DocumentWriteRecovery['request']> =
    Symbol('document-write-request');
