import { ClientError, ResponseContractError } from '../../../shared/clientError.js';
import { successCodeMessages } from '@nexus/api-success-codes';
import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import { requestPage } from '../../../shared/http/pageRequest.js';
import { lookupParams } from '../../../shared/http/pageParams.js';
import { recordParams } from '../../../shared/http/recordParams.js';
import { readRecord, readText, confirmMutation } from '../../../shared/http/recordContract.js';
import { requestExcel } from '../../../shared/http/requestExcel.js';
import type { LookupItem, LookupQuery } from '../../../shared/lookup.js';
import type {
    IdentityEntry,
    IdentityResource,
    IdentityTarget,
    PersonAccess,
    IdentityQuery,
} from '../identity.js';

const mutationCodes = {
    persons: {
        create: successCodeMessages.CREATED_PERSON,
        edit: successCodeMessages.UPDATED_PERSON,
    },
    users: { create: successCodeMessages.CREATED_USER, edit: successCodeMessages.UPDATED_USER },
} as const;

const readAccesses = (value: unknown): PersonAccess[] => {
    if (!Array.isArray(value))
        throw new ResponseContractError('No se recibieron las responsabilidades de la persona.');

    return value.map((access) => {
        if (!isRecord(access) || !isRecord(access.department) || !isRecord(access.role)) {
            throw new ResponseContractError(
                'Se recibió una responsabilidad incompleta. Actualiza el listado.',
            );
        }

        return {
            departmentId: readText(access.department, 'id'),
            departmentName: readText(access.department, 'name'),
            roleId: readText(access.role, 'id'),
            roleName: readText(access.role, 'name'),
        };
    });
};

const optionalText = (value: unknown) => (typeof value === 'string' ? value : '');

const normalizeEntry = (resource: IdentityResource, value: unknown): IdentityEntry => {
    const row = readRecord(value);
    return {
        id: row.id,
        version: row.version,
        name: readText(row, resource === 'persons' ? 'fullName' : 'name'),
        personId: optionalText(row.personId),
        personName: isRecord(row.person) ? readText(row.person, 'fullName') : '',
        departmentId: optionalText(row.departmentId),
        roleId: optionalText(row.roleId),
        departmentName: optionalText(row.departmentName),
        roleName: optionalText(row.roleName),
        accesses: resource === 'persons' ? readAccesses(row.accesses) : [],
    };
};

const paramsFor = (resource: IdentityResource, query: IdentityQuery, paginate = true) => {
    const params = recordParams(query, { paginate });

    if (resource === 'persons') {
        params.set('includeAccesses', 'true');
        params.set('department', query.department);
        params.set('role', query.role);
        params.set('strictDepartmentFilter', String(!!query.department));
    }

    return params;
};

export const identityService = {
    async personOptions(query: LookupQuery, signal: AbortSignal) {
        const result = await requestPage(
            `${API_PATHS.identity.persons}?${lookupParams(query)}`,
            signal,
        );

        return {
            ...result,
            data: result.data.map((row): LookupItem => ({
                id: readText(row, 'id'),
                title: readText(row, 'fullName'),
                data: row,
            })),
        };
    },
    async list(resource: IdentityResource, query: IdentityQuery, signal?: AbortSignal) {
        const result = await requestPage(
            `${API_PATHS.identity[resource]}?${paramsFor(resource, query)}`,
            signal,
        );
        return { ...result, data: result.data.map((value) => normalizeEntry(resource, value)) };
    },
    async save(
        resource: IdentityResource,
        target: IdentityTarget,
        payload: Record<string, unknown>,
        signal: AbortSignal,
    ) {
        const suffix =
            target.action === 'create'
                ? ''
                : `/${encodeURIComponent(target.row.id)}${target.action === 'password' ? '/password' : ''}`;
        const result = await apiClient.request(`${API_PATHS.identity[resource]}${suffix}`, {
            method: target.action === 'create' ? 'POST' : resource === 'persons' ? 'PUT' : 'PATCH',
            data: payload,
            signal,
        });
        const expected =
            target.action === 'password'
                ? successCodeMessages.UPDATED_USER_PASSWORD
                : mutationCodes[resource][target.action];
        confirmMutation(result, expected);
    },
    async export(resource: IdentityResource, query: IdentityQuery, signal: AbortSignal) {
        if (resource === 'persons' && query.role) {
            throw new ClientError(
                'Limpia el filtro de rol para exportar las responsabilidades por área.',
            );
        }

        return requestExcel(
            `${API_PATHS.reports.identity[resource]}?${paramsFor(resource, query, false)}`,
            signal,
        );
    },
};
