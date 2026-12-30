import { computed, onScopeDispose, ref, watch } from 'vue';
import type { InjectionKey } from 'vue';
import { ApiError } from '../http/apiError.js';
import { requestDocumentWrite } from '../http/documentWrite.js';
import type { DocumentWrite } from '../http/documentWrite.js';
import { createUuid } from '../utils/createUuid.js';
import { isRecord } from '../utils/isRecord.js';
import { clearConfirmedDraft, isCurrentDraft } from './useDocumentDraft.js';
import type { DocumentDraftTicket } from './useDocumentDraft.js';

const RECOVERY_MESSAGE =
    'El guardado está pendiente de confirmación. Cierra el formulario y selecciona Recuperar guardado en el listado.';

const STORAGE_ERROR =
    'El navegador no permite conservar el envío. Habilita el almacenamiento local antes de guardar.';

interface PendingWrite {
    operationId: string;
    request: DocumentWrite;
    draft?: DocumentDraftTicket;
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
        isRecord(request.payload) &&
        (value.draft === undefined ||
            (isRecord(value.draft) &&
                typeof value.draft.key === 'string' &&
                value.draft.id === value.operationId))
    );
};

export const useDocumentWriteRecovery = (path: string, userId: () => string | undefined) => {
    const storageKey = computed(() =>
        userId() ? `nexus.document-write:${userId()}:${path}` : undefined,
    );
    const pending = ref(false);
    const isSending = ref(false);

    const read = (key: string): PendingWrite | undefined => {
        const stored = localStorage.getItem(key) ?? sessionStorage.getItem(key);
        if (!stored) return undefined;

        const capture: unknown = JSON.parse(stored);
        if (!validatePending(capture, path)) throw new Error(STORAGE_ERROR);

        return capture;
    };

    const refreshPending = () => {
        const key = storageKey.value;

        try {
            pending.value = key !== undefined && read(key) !== undefined;
        } catch {
            pending.value = false;
        }
    };

    const syncPending = (event: StorageEvent) => {
        if (event.key === null || event.key === storageKey.value) refreshPending();
    };

    watch(storageKey, refreshPending, { immediate: true });
    window.addEventListener('storage', syncPending);
    onScopeDispose(() => window.removeEventListener('storage', syncPending));

    const clearPending = (key: string, operationId: string) => {
        if (read(key)?.operationId === operationId) {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        }

        refreshPending();
    };

    const send = async (
        capture: PendingWrite,
        key: string,
        signal: AbortSignal,
        replay: boolean,
        owner: string,
    ) => {
        isSending.value = true;

        try {
            const result = await requestDocumentWrite(capture.request, signal, capture.operationId);
            if (capture.draft) clearConfirmedDraft(capture.draft, owner);

            clearPending(key, capture.operationId);

            return result;
        } catch (error) {
            if (error instanceof ApiError) {
                const rejected =
                    error.meta.operationRejected === true ||
                    (!replay &&
                        error.code !== 'OPERATION_KEY_CONFLICT' &&
                        [400, 401, 403, 404, 409, 422].includes(error.status));

                if (rejected) {
                    clearPending(key, capture.operationId);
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

    const request = async (
        write: DocumentWrite,
        signal: AbortSignal,
        draft?: DocumentDraftTicket,
    ) => {
        const key = storageKey.value;
        const owner = userId();
        if (!key || !owner || signal.aborted)
            throw new Error('La sesión del guardado ya no está disponible.');

        if (isSending.value) throw new Error(RECOVERY_MESSAGE);

        const reserve = (): PendingWrite => {
            if (userId() !== owner || signal.aborted)
                throw new Error('La sesión del guardado ya no está disponible.');

            pending.value = read(key) !== undefined;
            if (pending.value) throw new Error(RECOVERY_MESSAGE);

            if (draft && !isCurrentDraft(draft, owner))
                throw new Error(
                    'El borrador cambió en otra pestaña. Cierra y vuelve a abrir el formulario.',
                );

            try {
                const serialized = JSON.stringify({
                    operationId: draft?.id ?? createUuid(),
                    request: write,
                    draft,
                });
                localStorage.setItem(key, serialized);
                // Se envía la misma captura serializada que quedará disponible para recuperar.
                return JSON.parse(serialized) as PendingWrite;
            } catch (error) {
                throw new Error(STORAGE_ERROR, { cause: error });
            }
        };

        const capture = navigator.locks
            ? await navigator.locks.request(key, { signal }, reserve)
            : reserve();

        pending.value = true;
        return send(capture, key, signal, false, owner);
    };

    const recover = async (signal: AbortSignal) => {
        const key = storageKey.value;
        const owner = userId();
        if (!key || !owner || isSending.value)
            throw new Error('Espera a que termine el envío actual.');

        const capture = read(key);
        if (!capture) throw new Error('El guardado pendiente ya no está disponible.');

        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(capture));

        return send(capture, key, signal, true, owner);
    };

    return { pending, isSending, request, recover };
};

export type DocumentWriteRecovery = ReturnType<typeof useDocumentWriteRecovery>;

export const documentWriteRequestKey: InjectionKey<DocumentWriteRecovery['request']> =
    Symbol('document-write-request');
