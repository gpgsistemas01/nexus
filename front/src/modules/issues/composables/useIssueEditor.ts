import { documentWriteRequestKey } from '../../../shared/composables/useDocumentWriteRecovery.js';
import { computed, inject, ref } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { ISSUE_CONFIG } from '../issueConfig.js';
import { useForm } from 'vee-validate';
import { useRecordForm } from '../../../shared/composables/useRecordForm.js';
import { draftOption, restoreDraftValues } from '../../../shared/composables/useDocumentDraft.js';
import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';
import { issueService } from '../services/issueService.js';
import { createInitialIssueValues, createIssueValidationSchema } from '../issueForm.js';
import { canRemoveIssueDetail, isIssueWriteTarget } from '../issueRules.js';
import { mapIssueFormToRequest } from '../mappers/issueRequestMapper.js';
import { addIssueDetail, updateIssueDetailSupply } from '../issueDetails.js';
import { useIssueHeaderSelection } from './useIssueHeaderSelection.js';
import type {
    IssueResource,
    IssueTarget,
    IssueValues,
    IssueField,
    IssueDetail,
    IssueSupplyChanges,
} from '../issue.js';
import type { MutationConfirmation } from '../../../shared/http/recordContract.js';

export const useIssueEditor = (options: {
    resource: IssueResource;
    target: IssueTarget;
    draft?: DocumentDraft;
    canChangeDepartment?: boolean;
    has: (permission: string) => boolean;
    onSaved: (result: MutationConfirmation) => void;
    onDenied: (status: number) => void;
}) => {
    const write = inject(documentWriteRequestKey, undefined);
    const { mode, document } = options.target;
    const { draft } = options;
    const restored = draft?.initial.value?.snapshot;
    const canSupplyOnCreate = computed(
        () => mode === 'create' && options.has(ISSUE_CONFIG[options.resource].supplyPermission),
    );
    const supplyImmediately = ref(
        canSupplyOnCreate.value &&
            (restored?.supplyImmediately ?? options.has(PERMISSIONS.ISSUES_AUTO_SUPPLY)),
    );
    const willSupplyOnCreate = computed(() => canSupplyOnCreate.value && supplyImmediately.value);
    const persistedIds = new Set(mode === 'edit' ? document.details.map(({ id }) => id) : []);
    const isReadOnly = mode === 'view' || mode === 'return';
    const canEditHeader = ['create', 'edit', 'header'].includes(mode);
    const canEditDetails = mode === 'create' || mode === 'edit' || mode === 'append';
    const validationSchema = createIssueValidationSchema({
        resource: options.resource,
        mode,
        getValues: () => form.values,
        willSupplyOnCreate: () => willSupplyOnCreate.value,
        persistedIds,
    });
    const form = useForm<IssueValues>({
        initialValues: restoreDraftValues(
            { ...createInitialIssueValues(document), ...(mode === 'append' && { details: [] }) },
            restored?.values,
        ),
        validateOnMount: false,
        validationSchema,
    });
    for (const field of Object.keys(validationSchema) as IssueField[])
        form.defineField(field, { validateOnModelUpdate: false });
    const record = useRecordForm(form, {
        onSaved: (confirmation: MutationConfirmation) => {
            draft?.stop();
            options.onSaved(confirmation);
        },
        onDenied: options.onDenied,
        isReadOnly: () => isReadOnly,
    });

    const update = (...[field, value]: Parameters<typeof record.update>) => {
        const previous = form.values[field];
        record.update(field, value);
        if (form.values[field] !== previous) draft?.markChanged();
    };

    const headerSelection = useIssueHeaderSelection({
        resource: options.resource,
        has: options.has,
        selectClient: (id) => update('clientId', id),
        values: form.values,
        document,
        restoredSelections: restored?.selections,
        canChangeDepartment: options.canChangeDepartment,
        isEnabled: () => canEditHeader && !record.isDisabled(),
        setHeaderField: (field, value) => {
            form.setFieldValue(field, value, false);
            form.setFieldError(field, undefined);
        },
    });

    const addDetail = (line: IssueDetail) => {
        if (canEditDetails)
            update('details', addIssueDetail(form.values.details, line, persistedIds));
    };

    const removeDetail = (id: string) => {
        if (canEditDetails)
            update(
                'details',
                form.values.details.filter((row) => row.id !== id || !canRemoveIssueDetail(row)),
            );
    };

    const updateDetailSupply = (id: string, changes: IssueSupplyChanges) => {
        if (mode !== 'supply' && !willSupplyOnCreate.value) return;

        update('details', updateIssueDetailSupply(form.values.details, id, changes));
    };

    const target = options.target;
    if (!isReadOnly)
        draft?.track(() => ({
            values: { ...form.values },
            selections: Object.fromEntries(
                Object.entries(headerSelection.initialOptions.value).map(([field, option]) => [
                    field,
                    draftOption(option),
                ]),
            ),
            supplyImmediately: supplyImmediately.value,
        }));

    const submit = isIssueWriteTarget(target)
        ? record.handleSubmit((values, signal) =>
              issueService.save(
                  {
                      resource: options.resource,
                      target,
                      payload: {
                          ...mapIssueFormToRequest(
                              values,
                              options.resource,
                              target.mode,
                              willSupplyOnCreate.value,
                              target.mode === 'edit' ? target.document : undefined,
                          ),
                          ...(canSupplyOnCreate.value && {
                              supplyImmediately: willSupplyOnCreate.value,
                          }),
                      },
                      signal,
                  },
                  write &&
                      ((request, activeSignal) => write(request, activeSignal, draft?.flush(true))),
              ),
          )
        : () => undefined;

    return {
        ...record,
        update,
        supplyImmediately,
        canSupplyOnCreate,
        willSupplyOnCreate,
        values: form.values,
        errors: form.errors,
        isReadOnly,
        canEditHeader,
        canEditDetails,
        headerSelection,
        addDetail,
        removeDetail,
        updateDetailSupply,
        submit,
    };
};
