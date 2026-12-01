import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { lookupParams, pageParams } from '../../../shared/http/pageParams.js';
import { requestPage } from '../../../shared/http/pageRequest.js';
import { readRecord, readState, readText } from '../../../shared/http/recordContract.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import type { LookupItem, LookupQuery } from '../../../shared/lookup.js';
import type { RecordQuery } from '../../../shared/list.js';

const directoryPath = API_PATHS.issueExternalProviders;

const option = (row: Record<string, unknown>): LookupItem => ({
    id: readText(row, 'id'),
    title: readText(row, 'name'),
    data: row,
});

const provider = (value: unknown) => {
    const row = readRecord(value);
    const department = isRecord(row.department) ? option(row.department) : undefined;
    return {
        id: row.id,
        version: row.version,
        name: readText(row, 'name'),
        isActive: readState(row),
        department,
        departmentName: department?.title ?? 'Sin área asignada',
    };
};

export type ExternalIssueProvider = ReturnType<typeof provider>;

export const issueExternalDirectoryService = {
    async list(query: LookupQuery, signal: AbortSignal, departmentId: string) {
        const params = lookupParams(query);
        params.set('departmentId', departmentId);
        const page = await requestPage(`${directoryPath}?${params}`, signal);
        return { ...page, data: page.data.map(option) };
    },
    async listDirectory(query: RecordQuery, signal: AbortSignal) {
        const params = pageParams(query);
        params.set('management', 'true');
        const page = await requestPage(`${directoryPath}?${params}`, signal);
        return { ...page, data: page.data.map(provider) };
    },
    async save(
        values: { name: string; departmentId: string; isActive: boolean },
        signal: AbortSignal,
        current?: ExternalIssueProvider,
    ) {
        const { entry } = await apiClient.request<{ entry: Record<string, unknown> }>(
            current ? `${directoryPath}/${encodeURIComponent(current.id)}` : directoryPath,
            {
                method: current ? 'PUT' : 'POST',
                signal,
                data: {
                    name: values.name.trim(),
                    departmentId: values.departmentId,
                    ...(current && { isActive: values.isActive, expectedVersion: current.version }),
                },
            },
        );
        return provider(entry);
    },
};
