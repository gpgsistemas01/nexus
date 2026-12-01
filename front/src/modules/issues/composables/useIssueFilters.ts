import { computed, reactive } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { issueLookupService } from '../services/issueLookupService.js';
import { useIssueDepartments } from './useIssueDepartments.js';
import { materialCatalogService } from '../../../shared/services/materialCatalogService.js';
import { ISSUE_CONFIG, ISSUE_FILTER_SELECTS } from '../issueConfig.js';
import { emptyIssueFilters } from '../issueForm.js';
import type { IssueResource, IssueLookup } from '../issue.js';

export const useIssueFilters = (resource: IssueResource, has: (permission: string) => boolean) => {
    const values = reactive(emptyIssueFilters());

    const createFilterLookup = (kind: IssueLookup, permission: string) =>
        useRemoteLookup(
            (search, page, signal) =>
                issueLookupService.list({ kind, resource, search, page }, signal),
            computed(() => has(permission)),
        );

    const itemPermission =
        resource === 'wastes' ? PERMISSIONS.WASTES_READ : PERMISSIONS.MATERIALS_READ;
    const lookups = {
        items: useRemoteLookup(
            (search, page, signal) =>
                resource === 'wastes'
                    ? issueLookupService.list({ kind: 'items', resource, search, page }, signal)
                    : materialCatalogService.list(resource, { search, page }, signal),
            computed(() => has(itemPermission)),
        ),
        clients: createFilterLookup('clients', PERMISSIONS.CLIENTS_READ),
        departments: useIssueDepartments({
            resource,
            isEnabled: () => has(PERMISSIONS.DEPARTMENTS_READ),
            getSelectedId: () => values.departmentId,
            selectDefault: (id) => (values.departmentId = id),
        }),
        persons: createFilterLookup('persons', PERMISSIONS.PERSONS_READ),
        statuses: createFilterLookup('statuses', PERMISSIONS.FULFILLMENT_STATUSES_READ),
    };
    const selects = computed(() =>
        [
            ...ISSUE_FILTER_SELECTS,
            {
                field: 'itemId',
                kind: 'items',
                label: ISSUE_CONFIG[resource].item,
                permission: itemPermission,
            } as const,
        ].map((item) => ({
            ...item,
            state: lookups[item.kind].state.value,
            isDisabled:
                !has(item.permission) ||
                (item.kind === 'departments' && lookups.departments.isLocked.value),
            hint:
                item.kind === 'departments' && lookups.departments.isLocked.value
                    ? 'Su cuenta utiliza únicamente esta área.'
                    : '',
        })),
    );

    const clear = () => {
        const departmentId = lookups.departments.isLocked.value ? values.departmentId : '';
        Object.assign(values, emptyIssueFilters(), { departmentId });
        for (const lookup of Object.values(lookups)) lookup.updateSearch('');
    };

    return { values, lookups, selects, clear, isDepartmentLocked: lookups.departments.isLocked };
};
