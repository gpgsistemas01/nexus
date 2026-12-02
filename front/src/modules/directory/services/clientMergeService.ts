import { successCodeMessages } from '@nexus/api-success-codes';
import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import {
    readRecord,
    readText,
    readState,
    confirmMutation,
} from '../../../shared/http/recordContract.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import { ResponseContractError } from '../../../shared/clientError.js';

const invalid = () => new ResponseContractError('El servidor devolvió una revisión incompleta.');

const readClient = (value: unknown) => {
    const row = readRecord(value);
    return {
        id: row.id,
        name: readText(row, 'name'),
        isActive: readState(row),
        advisorName: typeof row.advisorName === 'string' ? row.advisorName : '',
    };
};

const count = (value: unknown) => {
    if (!Number.isSafeInteger(value) || Number(value) < 0) throw invalid();

    return Number(value);
};

const pairPath = (sourceId: string) =>
    `${API_PATHS.directory.clients}/${encodeURIComponent(sourceId)}`;

export const clientMergeService = {
    async groups(page: string, signal: AbortSignal) {
        const params = new URLSearchParams({ page });
        const result = await apiClient.request(
            `${API_PATHS.directory.clients}/duplicates?${params}`,
            { signal },
        );
        if (
            !isRecord(result) ||
            !Array.isArray(result.groups) ||
            typeof result.hasMore !== 'boolean'
        )
            throw invalid();

        const groups = result.groups.map((group: unknown) => {
            if (!Array.isArray(group) || group.length < 2) throw invalid();

            return group.map((entry: unknown) => {
                if (!isRecord(entry)) throw invalid();

                return { ...readClient(entry), issues: count(entry.issues) };
            });
        });
        return { groups, hasMore: result.hasMore };
    },
    async preview(sourceId: string, targetId: string, signal: AbortSignal) {
        const params = new URLSearchParams({ targetId });
        const result = await apiClient.request(`${pairPath(sourceId)}/merge-preview?${params}`, {
            signal,
        });
        if (!isRecord(result) || !isRecord(result.counts) || !Array.isArray(result.issues))
            throw invalid();

        const source = readClient(result.source);
        const target = readClient(result.target);
        const revision = readText(result, 'revision');
        if (source.id !== sourceId || target.id !== targetId || !/^[a-f0-9]{64}$/.test(revision))
            throw invalid();

        const counts = {
            materials: count(result.counts.materials),
            consumables: count(result.counts.consumables),
            wastes: count(result.counts.wastes),
        };
        const issues = result.issues.map((issue: unknown) => {
            if (!isRecord(issue)) throw invalid();

            return {
                id: readText(issue, 'id'),
                folio: readText(issue, 'folio'),
                before: readText(issue, 'before'),
                after: readText(issue, 'after'),
            };
        });
        return { source, target, revision, counts, issues };
    },
    async merge(
        sourceId: string,
        targetId: string,
        revision: string,
        reason: string,
        signal: AbortSignal,
    ) {
        const result = await apiClient.request(`${pairPath(sourceId)}/merge`, {
            method: 'POST',
            data: { targetId, expectedRevision: revision, reason },
            signal,
        });
        return confirmMutation(result, successCodeMessages.MERGED_CLIENT);
    },
};
