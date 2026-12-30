import { computed, onBeforeUnmount, watch } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import {
    isInternalClientName,
    resolveAdvisorDepartmentByClientName,
    resolveProjectNumberByClientAndDepartment,
} from '@nexus/issue-header-rules';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { draftOption } from '../../../shared/composables/useDocumentDraft.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import { issueExternalDirectoryService } from '../services/issueExternalDirectoryService.js';
import { issueLookupService } from '../services/issueLookupService.js';
import { useIssueDepartments } from './useIssueDepartments.js';
import type { IssueResource, IssueValues, IssueDocument } from '../issue.js';
import type { LookupItem } from '../../../shared/lookup.js';

const getCoordinatorDepartment = (advisor: LookupItem | undefined) => {
    const accesses = advisor?.data.accesses;
    if (!Array.isArray(accesses)) return;

    const departments = new Map<string, string>();

    for (const access of accesses) {
        if (!isRecord(access) || !isRecord(access.role) || access.role.key !== 'coordinator')
            continue;

        const department = access.department;
        if (
            isRecord(department) &&
            department.isActive !== false &&
            typeof department.id === 'string' &&
            typeof department.name === 'string'
        )
            departments.set(department.id, department.name);
    }

    if (departments.size === 1) return departments.entries().next().value;
};

export const useIssueHeaderSelection = (options: {
    resource: IssueResource;
    values: IssueValues;
    document?: IssueDocument;
    restoredSelections?: Record<string, LookupItem | undefined>;
    canChangeDepartment?: boolean;
    isEnabled: () => boolean;
    has: (permission: string) => boolean;
    selectClient: (id: string) => void;
    setHeaderField: (
        field:
            | 'advisorId'
            | 'requesterId'
            | 'projectNumber'
            | 'departmentId'
            | 'externalIssueProviderId',
        value: string,
    ) => void;
}) => {
    const canReadClients = computed(() => options.has(PERMISSIONS.CLIENTS_READ));
    const canReadDepartments = computed(() => options.has(PERMISSIONS.DEPARTMENTS_READ));
    const canReadPersons = computed(() => options.has(PERMISSIONS.PERSONS_READ));
    const clients = useRemoteLookup(
        (search, page, signal) =>
            issueLookupService.list(
                {
                    kind: 'clients',
                    resource: options.resource,
                    search,
                    page,
                    filters: { onlyActive: 'true' },
                },
                signal,
            ),
        computed(() => options.isEnabled() && canReadClients.value),
    );
    const usesExternalProvider = computed(() => options.values.requesterType === 'external');
    const externalProviders = useRemoteLookup(
        (search, page, signal) =>
            issueExternalDirectoryService.list(
                { search, page },
                signal,
                options.values.departmentId,
            ),
        computed(
            () =>
                options.has(PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE) &&
                options.isEnabled() &&
                usesExternalProvider.value &&
                !!options.values.departmentId,
        ),
        { preload: false, dependency: computed(() => options.values.departmentId) },
    );
    const isDocumentDepartmentLocked = options.canChangeDepartment === false && !!options.document;
    const departments = useIssueDepartments({
        resource: options.resource,
        isEnabled: () =>
            options.isEnabled() && canReadDepartments.value && !isDocumentDepartmentLocked,
        getSelectedId: () => options.values.departmentId,
        selectDefault: (id) => {
            if (!options.document) options.setHeaderField('departmentId', id);
        },
    });
    const isDepartmentLocked = computed(
        () => isDocumentDepartmentLocked || departments.isLocked.value,
    );

    const createInitialOption = (id: string, title: string): LookupItem => ({
        id,
        title,
        data: {},
    });

    const issueDocument = options.document;

    const restoredOption = (field: keyof IssueValues, allowed: boolean) => {
        const entry = options.restoredSelections?.[field];
        return allowed && entry?.id === options.values[field] ? draftOption(entry) : undefined;
    };

    const selectedClient = useSelectedOption(
        clients.items,
        () => options.values.clientId,
        () =>
            restoredOption('clientId', canReadClients.value) ??
            (issueDocument
                ? createInitialOption(issueDocument.clientId, issueDocument.clientName)
                : undefined),
    );
    const selectedDepartment = useSelectedOption(
        departments.items,
        () => options.values.departmentId,
        () =>
            restoredOption('departmentId', canReadDepartments.value) ??
            (issueDocument
                ? createInitialOption(issueDocument.departmentId, issueDocument.departmentName)
                : undefined),
    );
    const clientName = computed(() => selectedClient.value?.title ?? '');
    const departmentName = computed(() => selectedDepartment.value?.title ?? '');
    const advisors = useRemoteLookup(
        (search, page, signal) =>
            issueLookupService.list(
                {
                    kind: 'persons',
                    resource: options.resource,
                    search,
                    page,
                    filters: {
                        ...(canReadClients.value && {
                            recommendForClientId: options.values.clientId,
                        }),
                        ...(isInternalClientName(clientName.value)
                            ? { role: 'Coordinador', includeAccesses: 'true' }
                            : {
                                  department: resolveAdvisorDepartmentByClientName({
                                      clientName: clientName.value,
                                  }),
                                  strictDepartmentFilter: 'true',
                              }),
                    },
                },
                signal,
            ),
        computed(() => options.isEnabled() && canReadPersons.value && !!clientName.value),
        { dependency: computed(() => `${options.values.clientId}:${clientName.value}`) },
    );

    let pendingDepartment: AbortController | undefined;

    const cancelDepartmentSuggestion = () => pendingDepartment?.abort();

    onBeforeUnmount(cancelDepartmentSuggestion);

    const suggestCoordinatorDepartment = async (advisorId: string) => {
        cancelDepartmentSuggestion();
        if (
            !advisorId ||
            !options.isEnabled() ||
            !isInternalClientName(clientName.value) ||
            !canReadDepartments.value ||
            isDepartmentLocked.value
        )
            return;

        const suggestion = getCoordinatorDepartment(
            advisors.items.value.find(({ id }) => id === advisorId),
        );
        if (!suggestion || suggestion[0] === options.values.departmentId) return;

        const [id, name] = suggestion;

        const selectDepartment = (department: LookupItem) => {
            selectedDepartment.value = department;
            options.setHeaderField('departmentId', department.id);
        };

        const isSuggestedDepartment = (item: LookupItem) => item.id === id && !item.isDisabled;

        const loaded = departments.items.value.find(isSuggestedDepartment);

        if (loaded) {
            selectDepartment(loaded);
            return;
        }

        const controller = new AbortController();
        pendingDepartment = controller;

        try {
            const result = await issueLookupService.list(
                { kind: 'departments', resource: options.resource, search: name, page: 1 },
                controller.signal,
            );
            const department = result.data.find(isSuggestedDepartment);
            if (department && !controller.signal.aborted && options.isEnabled())
                selectDepartment(department);
        } catch {
            // El selector de Área permanece disponible para elegir o reintentar manualmente.
        } finally {
            if (pendingDepartment === controller) pendingDepartment = undefined;
        }
    };

    watch(
        () => options.values.advisorId,
        (id) => void suggestCoordinatorDepartment(id),
        { flush: 'sync' },
    );

    const requesters = useRemoteLookup(
        (search, page, signal) =>
            issueLookupService.list(
                {
                    kind: 'persons',
                    resource: options.resource,
                    search,
                    page,
                    filters: { department: departmentName.value, strictDepartmentFilter: 'true' },
                },
                signal,
            ),
        computed(
            () =>
                options.isEnabled() &&
                !usesExternalProvider.value &&
                canReadPersons.value &&
                !!departmentName.value,
        ),
        { dependency: departmentName },
    );

    const selectedAdvisor = useSelectedOption(
        advisors.items,
        () => options.values.advisorId,
        () =>
            restoredOption('advisorId', canReadPersons.value) ??
            (issueDocument
                ? createInitialOption(issueDocument.advisorId, issueDocument.advisorName)
                : undefined),
    );
    const selectedRequester = useSelectedOption(
        requesters.items,
        () => options.values.requesterId,
        () =>
            restoredOption('requesterId', canReadPersons.value) ??
            (issueDocument
                ? createInitialOption(issueDocument.requesterId, issueDocument.requesterName)
                : undefined),
    );
    const selectedExternalProvider = useSelectedOption(
        externalProviders.items,
        () => options.values.externalIssueProviderId,
        () =>
            restoredOption(
                'externalIssueProviderId',
                options.has(PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE),
            ) ??
            (issueDocument?.externalIssueProviderId && issueDocument.externalIssueProviderName
                ? createInitialOption(
                      issueDocument.externalIssueProviderId,
                      issueDocument.externalIssueProviderName,
                  )
                : undefined),
    );
    const initialOptions = computed(() => ({
        clientId: selectedClient.value,
        departmentId: selectedDepartment.value,
        advisorId: selectedAdvisor.value,
        externalIssueProviderId: selectedExternalProvider.value,
        requesterId: selectedRequester.value,
    }));
    let keepRestoredProject = !!options.restoredSelections;

    const updateSuggestedProjectNumber = () =>
        options.setHeaderField(
            'projectNumber',
            resolveProjectNumberByClientAndDepartment({
                clientName: clientName.value,
                departmentName: departmentName.value,
            }),
        );

    watch(
        () => options.values.clientId,
        () => {
            keepRestoredProject = false;
            options.setHeaderField('advisorId', '');
            options.setHeaderField('projectNumber', '');
        },
        { flush: 'sync' },
    );

    const clearRequester = () => {
        options.setHeaderField('externalIssueProviderId', '');
        options.setHeaderField('requesterId', '');
    };

    watch(
        () => options.values.departmentId,
        () => {
            keepRestoredProject = false;
            cancelDepartmentSuggestion();
            clearRequester();
            options.setHeaderField('projectNumber', '');
        },
        { flush: 'sync' },
    );

    watch(usesExternalProvider, clearRequester, { flush: 'sync' });

    watch([clientName, departmentName], () => {
        if (options.isEnabled() && !keepRestoredProject) updateSuggestedProjectNumber();
    });

    const selectCreatedClient = (item: LookupItem) => {
        if (!options.isEnabled()) return;

        if (item.isDisabled) {
            void clients.refresh();
            return;
        }

        selectedClient.value = item;
        options.selectClient(item.id);
        clients.updateSearch('');
        void clients.refresh();
    };

    return {
        selectCreatedClient,
        clients,
        departments,
        isDepartmentLocked,
        advisors,
        requesters,
        externalProviders,
        initialOptions,
        selectedExternalProvider,
        canReadClients,
        canReadDepartments,
        canReadPersons,
    };
};
