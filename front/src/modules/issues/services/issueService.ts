import type { DocumentWriteSender } from '../../../shared/http/documentWrite.js';
import { requestDocumentWrite } from '../../../shared/http/documentWrite.js';
import { ResponseContractError } from '../../../shared/clientError.js';
import { successCodeMessages } from '@nexus/api-success-codes';
import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { requestPage } from '../../../shared/http/pageRequest.js';
import { recordParams } from '../../../shared/http/recordParams.js';
import { requestExcel } from '../../../shared/http/requestExcel.js';
import { reportParams } from '../../../shared/report.js';
import type { ReportScope } from '../../../shared/report.js';
import type { IssueResource, IssueQuery, IssueWriteTarget } from '../issue.js';
import { normalizeIssueDocument, normalizeIssueRow } from '../mappers/issueResponseMapper.js';

const buildIssueQueryParams = (query: IssueQuery) => {
    const params = recordParams(query);
    for (const key of [
        'startDate',
        'endDate',
        'clientId',
        'departmentId',
        'personId',
        'itemId',
        'fulfillmentStatusId',
        'observationsSearch',
    ] as const)
        params.set(key, query[key]);
    return params;
};

const ISSUE_SUCCESS_CODES = {
    goods: {
        created: successCodeMessages.CREATED_GOODS_ISSUE,
        updated: successCodeMessages.UPDATED_GOODS_ISSUE,
    },
    wastes: {
        created: successCodeMessages.CREATED_WASTE_ISSUE,
        updated: successCodeMessages.UPDATED_WASTE_ISSUE,
    },
};
export const issueService = {
    async list(resource: IssueResource, query: IssueQuery, signal: AbortSignal) {
        const result = await requestPage(
            `${API_PATHS.issues[resource]}?${buildIssueQueryParams(query)}`,
            signal,
        );
        return { ...result, data: result.data.map((row) => normalizeIssueRow(row, resource)) };
    },
    async get(resource: IssueResource, id: string, signal: AbortSignal) {
        const result = await apiClient.request<Record<string, unknown>>(
            `${API_PATHS.issues[resource]}/${encodeURIComponent(id)}`,
            { signal },
        );
        const document = normalizeIssueDocument(
            result[resource === 'wastes' ? 'wasteIssue' : 'goodsIssue'],
            resource,
        );
        if (document.id !== id)
            throw new ResponseContractError('La salida recibida no coincide con la solicitada.');

        return document;
    },
    async save(
        options: {
            resource: IssueResource;
            target: IssueWriteTarget;
            payload: Record<string, unknown>;
            signal: AbortSignal;
        },
        write: DocumentWriteSender = requestDocumentWrite,
    ) {
        const { resource, target, payload, signal } = options;
        const isCreating = target.mode === 'create';
        const documentPath = isCreating ? '' : `/${encodeURIComponent(target.document.id)}`;
        const section =
            target.mode === 'header'
                ? '/header'
                : ['append', 'supply'].includes(target.mode)
                  ? '/details'
                  : '';
        return write(
            {
                path: `${API_PATHS.issues[resource]}${documentPath}${section}`,
                method: isCreating || target.mode === 'append' ? 'POST' : 'PATCH',
                payload,
                successCode:
                    ISSUE_SUCCESS_CODES[resource === 'wastes' ? 'wastes' : 'goods'][
                        isCreating ? 'created' : 'updated'
                    ],
            },
            signal,
        );
    },
    async returnDetail(
        options: {
            resource: IssueResource;
            documentId: string;
            detailId: string;
            payload: Record<string, unknown>;
            signal: AbortSignal;
        },
        write: DocumentWriteSender = requestDocumentWrite,
    ) {
        const { resource, documentId, detailId, payload, signal } = options;
        return write(
            {
                path: `${API_PATHS.issues[resource]}/${encodeURIComponent(documentId)}/details/${encodeURIComponent(detailId)}/returns`,
                method: 'PATCH',
                payload,
                successCode:
                    ISSUE_SUCCESS_CODES[resource === 'wastes' ? 'wastes' : 'goods'].updated,
            },
            signal,
        );
    },
    export(resource: IssueResource, query: IssueQuery, scope: ReportScope, signal: AbortSignal) {
        const params = reportParams(buildIssueQueryParams(query), scope);
        return requestExcel(`${API_PATHS.reports.issues[resource]}?${params}`, signal);
    },
};
