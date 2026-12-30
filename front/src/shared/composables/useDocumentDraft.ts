import { onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import type { LookupItem } from '../lookup.js';
import { createUuid } from '../utils/createUuid.js';
import { isRecord } from '../utils/isRecord.js';
import { getLookupArticle } from '../utils/articleOptions.js';

const DRAFT_PREFIX = 'nexus.document-draft:v1:';
const UNAVAILABLE = 'El navegador no pudo conservar el borrador.';
const CHANGED = 'El borrador cambió en otra pestaña. Cierra y vuelve a abrir el formulario.';

export interface DocumentDraftTicket {
    key: string;
    id: string;
}

export interface DocumentDraftSnapshot {
    values: Record<string, unknown>;
    selections?: Record<string, LookupItem | undefined>;
    supplyImmediately?: boolean;
}

export interface DetailDraftSnapshot {
    values: Record<string, unknown>;
    selected?: LookupItem;
    stripOrDirect?: boolean;
    costIsTotal?: boolean;
    costTotalByArea?: boolean;
}

export interface StoredDocumentDraft {
    id: string;
    revision: string;
    snapshot: DocumentDraftSnapshot;
    line?: DetailDraftSnapshot;
}

const readDraft = (key: string): StoredDocumentDraft | undefined => {
    const raw = localStorage.getItem(key);
    if (!raw) return;

    const value: unknown = JSON.parse(raw);
    if (
        !isRecord(value) ||
        typeof value.id !== 'string' ||
        typeof value.revision !== 'string' ||
        !isRecord(value.snapshot) ||
        !isRecord(value.snapshot.values) ||
        (value.line !== undefined && (!isRecord(value.line) || !isRecord(value.line.values)))
    )
        throw new Error(UNAVAILABLE);

    return value as unknown as StoredDocumentDraft;
};

export const isCurrentDraft = (ticket: DocumentDraftTicket, userId: string) =>
    ticket.key.startsWith(`${DRAFT_PREFIX}${userId}:`) && readDraft(ticket.key)?.id === ticket.id;

export const clearConfirmedDraft = (ticket: DocumentDraftTicket, userId: string) => {
    if (isCurrentDraft(ticket, userId)) localStorage.removeItem(ticket.key);
};

export const restoreDraftValues = <Values extends object>(
    defaults: Values,
    values?: Record<string, unknown>,
): Values => {
    if (!values) return defaults;

    const entries = Object.entries(defaults).map(([key, initial]) => {
        const value = values[key];
        const compatible = Array.isArray(initial)
            ? Array.isArray(value) &&
              value.every((row) => isRecord(row) && typeof row.id === 'string')
            : typeof value === typeof initial;
        return [key, compatible ? value : initial];
    });
    return Object.fromEntries(entries) as Values;
};

export const draftOption = (option?: LookupItem, withArticle = false): LookupItem | undefined => {
    if (!option || typeof option.id !== 'string' || typeof option.title !== 'string') return;

    const article = withArticle ? getLookupArticle(option) : {};
    const { id, name, base, height, presentation, unitMeasure, sourceMaterialId, internalSku } =
        article;
    const data = withArticle && isRecord(option.data) ? option.data : {};
    const supplier = isRecord(data.supplier) ? data.supplier : undefined;

    return {
        id: option.id,
        title: option.title,
        isDisabled: option.isDisabled === true,
        data: withArticle
            ? {
                  material: {
                      id,
                      name,
                      base,
                      height,
                      presentation,
                      unitMeasure,
                      sourceMaterialId,
                      internalSku,
                  },
                  internalSku: data.internalSku,
                  maxUnitCost: data.maxUnitCost,
                  supplier: supplier && { id: supplier.id, tradeName: supplier.tradeName },
                  supplierId: data.supplierId,
              }
            : {},
    };
};

export const useDocumentDraft = (options: {
    userId: () => string | undefined;
    path: string;
    scope?: string;
    revision: string;
}) => {
    const owner = options.userId();
    const key =
        owner && options.scope ? `${DRAFT_PREFIX}${owner}:${options.path}:${options.scope}` : '';
    const problem = ref('');
    const offered = shallowRef<StoredDocumentDraft>();
    const initial = shallowRef<StoredDocumentDraft>();
    const line = shallowRef<DetailDraftSnapshot>();
    let id = createUuid();
    let persisted = false;
    let readSnapshot: (() => DocumentDraftSnapshot) | undefined;
    let previous = '';
    let stopped = false;
    let changed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (key) {
        try {
            offered.value = readDraft(key);
        } catch {
            problem.value = UNAVAILABLE;
        }
    }

    const resume = () => {
        const saved = offered.value;
        if (!saved || saved.revision !== options.revision) return;

        try {
            if (options.userId() !== owner || readDraft(key)?.id !== saved.id) {
                problem.value = CHANGED;
                return;
            }
        } catch {
            problem.value = UNAVAILABLE;
            return;
        }

        initial.value = saved;
        line.value = saved.line;
        id = saved.id;
        persisted = true;
        offered.value = undefined;
    };

    const discard = () => {
        try {
            if (options.userId() !== owner || readDraft(key)?.id !== offered.value?.id)
                throw new Error(CHANGED);

            localStorage.removeItem(key);
            offered.value = undefined;
        } catch (error) {
            problem.value =
                error instanceof Error && error.message === CHANGED ? CHANGED : UNAVAILABLE;
        }
    };

    const flush = (required = false): DocumentDraftTicket | undefined => {
        clearTimeout(timer);
        if (
            !key ||
            !readSnapshot ||
            stopped ||
            options.userId() !== owner ||
            (!required && !changed)
        )
            return;

        try {
            const capture = {
                id,
                revision: options.revision,
                snapshot: readSnapshot(),
                line: line.value,
            };
            const serialized = JSON.stringify(capture);
            if (!required && serialized === previous) return;

            const stored = readDraft(key);
            if (stored?.id !== (persisted ? id : undefined)) throw new Error(CHANGED);

            localStorage.setItem(key, serialized);
            previous = serialized;
            persisted = true;
            problem.value = '';
            return { key, id };
        } catch (error) {
            problem.value =
                error instanceof Error && error.message === CHANGED ? CHANGED : UNAVAILABLE;
            if (required) throw new Error(problem.value, { cause: error });
        }
    };

    const track = (capture: () => DocumentDraftSnapshot) => {
        if (!key) return;

        readSnapshot = capture;
        previous = JSON.stringify({
            id,
            revision: options.revision,
            snapshot: capture(),
            line: line.value,
        });
        watch(
            () => [capture(), line.value],
            () => {
                clearTimeout(timer);
                timer = setTimeout(() => flush(), 250);
            },
            { deep: true },
        );
    };

    const markChanged = () => {
        changed = true;
        clearTimeout(timer);
        timer = setTimeout(() => flush(), 250);
    };

    const trackLine = (capture: () => DetailDraftSnapshot) => {
        if (!key) return;

        watch(
            capture,
            (value) => {
                line.value = value;
            },
            { deep: true },
        );
    };

    const saveBeforeLeaving = () => flush();

    const saveWhenHidden = () => {
        if (document.visibilityState === 'hidden') flush();
    };

    if (key) {
        window.addEventListener('pagehide', saveBeforeLeaving);
        document.addEventListener('visibilitychange', saveWhenHidden);
        onBeforeUnmount(() => {
            flush();
            window.removeEventListener('pagehide', saveBeforeLeaving);
            document.removeEventListener('visibilitychange', saveWhenHidden);
        });
    }

    const stop = () => {
        stopped = true;
        clearTimeout(timer);
    };

    return {
        initial,
        offered,
        problem,
        line,
        resume,
        discard,
        track,
        trackLine,
        markChanged,
        flush,
        stop,
    };
};

export type DocumentDraft = ReturnType<typeof useDocumentDraft>;
