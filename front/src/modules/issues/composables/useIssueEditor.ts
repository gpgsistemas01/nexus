import { documentWriteRequestKey } from '../../../shared/composables/useDocumentWriteRecovery.js';
import { computed, inject, ref } from 'vue';
import { PERMISSIONS } from '@nexus/permissions';
import { ISSUE_CONFIG } from '../issueConfig.js';
import { useForm } from 'vee-validate';
import { useRecordForm } from '../../../shared/composables/useRecordForm.js';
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
    canChangeDepartment?: boolean;
    has: (permission: string) => boolean;
    onSaved: (result: MutationConfirmation) => void;
    onDenied: (status: number) => void;
}) => {
    const write = inject(documentWriteRequestKey, undefined);
    const { mode, document } = options.target;
    const canSupplyOnCreate = computed(
        () => mode === 'create' && options.has(ISSUE_CONFIG[options.resource].supplyPermission),
    );
    const supplyImmediately = ref(
        canSupplyOnCreate.value && options.has(PERMISSIONS.ISSUES_AUTO_SUPPLY),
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
        initialValues: {
            ...createInitialIssueValues(document),
            ...(mode === 'append' && { details: [] }),
        },
        validateOnMount: false,
        validationSchema,
    });
    for (const field of Object.keys(validationSchema) as IssueField[])
        form.defineField(field, { validateOnModelUpdate: false });
    const record = useRecordForm(form, {
        onSaved: options.onSaved,
        onDenied: options.onDenied,
        isReadOnly: () => isReadOnly,
    });
    const headerSelection = useIssueHeaderSelection({
        resource: options.resource,
        has: options.has,
        selectClient: (id) => record.update('clientId', id),
        values: form.values,
        document,
        canChangeDepartment: options.canChangeDepartment,
        isEnabled: () => canEditHeader && !record.isDisabled(),
        setHeaderField: (field, value) => {
            form.setFieldValue(field, value, false);
            form.setFieldError(field, undefined);
        },
    });

    const addDetail = (line: IssueDetail) => {
        if (canEditDetails)
            record.update('details', addIssueDetail(form.values.details, line, persistedIds));
    };

    const removeDetail = (id: string) => {
        if (canEditDetails)
            record.update(
                'details',
                form.values.details.filter((row) => row.id !== id || !canRemoveIssueDetail(row)),
            );
    };

    const updateDetailSupply = (id: string, changes: IssueSupplyChanges) => {
        if (mode !== 'supply' && !willSupplyOnCreate.value) return;

        record.update('details', updateIssueDetailSupply(form.values.details, id, changes));
    };

    const target = options.target;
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
                  write,
              ),
          )
        : () => undefined;

    return {
        ...record,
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
