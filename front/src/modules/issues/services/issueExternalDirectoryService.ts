import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { lookupParams } from '../../../shared/http/pageParams.js';
import { requestPage } from '../../../shared/http/pageRequest.js';
import { readText } from '../../../shared/http/recordContract.js';
import type { LookupItem, LookupQuery } from '../../../shared/lookup.js';

const directoryPath = API_PATHS.issueExternalProviders;

const entryPath = (providerId?: string) =>
    providerId ? `${directoryPath}/${encodeURIComponent(providerId)}/contacts` : directoryPath;

const option = (row: Record<string, unknown>, providerId?: string): LookupItem => ({
    id: readText(row, 'id'),
    title: readText(row, providerId ? 'fullName' : 'name'),
    data: row,
});

export const issueExternalDirectoryService = {
    async list(query: LookupQuery, signal: AbortSignal, providerId?: string) {
        const page = await requestPage(`${entryPath(providerId)}?${lookupParams(query)}`, signal);
        return { ...page, data: page.data.map((row) => option(row, providerId)) };
    },
    async create(name: string, providerId?: string) {
        const { entry } = await apiClient.request<{ entry: Record<string, unknown> }>(
            entryPath(providerId),
            { method: 'POST', data: { name } },
        );
        return option(entry, providerId);
    },
};
