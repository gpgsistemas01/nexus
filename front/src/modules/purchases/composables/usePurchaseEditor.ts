import { documentWriteRequestKey } from '../../../shared/composables/useDocumentWriteRecovery.js';
import { GOODS_RECEIPT_STATUS_NAMES } from '@nexus/purchase-statuses';
import { computed, inject, watch } from 'vue';
import { useForm } from 'vee-validate';
import { PERMISSIONS } from '@nexus/permissions';
import { useRecordForm } from '../../../shared/composables/useRecordForm.js';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { draftOption, restoreDraftValues } from '../../../shared/composables/useDocumentDraft.js';
import type { DocumentDraft } from '../../../shared/composables/useDocumentDraft.js';
import type { LookupItem } from '../../../shared/lookup.js';
import { purchaseService } from '../services/purchaseService.js';
import { purchaseLookupService } from '../services/purchaseLookupService.js';
import { createInitialPurchaseValues, createPurchaseValidationSchema } from '../purchaseForm.js';
import { mapPurchaseFormToRequest } from '../mappers/purchaseRequestMapper.js';
import { calculatePurchaseTotals } from '../purchaseCalculations.js';
import type {
    PurchaseTarget,
    PurchaseField,
    PurchaseValues,
    PurchaseResource,
    PurchaseDetail,
} from '../purchase.js';
import type { MutationConfirmation } from '../../../shared/http/recordContract.js';

export const usePurchaseEditor = (options: {
    resource: PurchaseResource;
    target: PurchaseTarget;
    draft?: DocumentDraft;
    has: (permission: string) => boolean;
    onSaved: (confirmation: MutationConfirmation) => void;
    onDenied: (status: number) => void;
}) => {
    const write = inject(documentWriteRequestKey, undefined);
    const document = options.target.action === 'create' ? undefined : options.target.document;
    const { draft } = options;
    const restored = draft?.initial.value?.snapshot;
    const isReadOnly = options.target.action === 'view';
    const validationSchema = createPurchaseValidationSchema(() => form.values, document);
    const form = useForm<PurchaseValues>({
        initialValues: restoreDraftValues(createInitialPurchaseValues(document), restored?.values),
        validateOnMount: false,
        validationSchema,
    });
    for (const field of Object.keys(validationSchema) as PurchaseField[])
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

    const canSuppliers = computed(() => options.has(PERMISSIONS.SUPPLIERS_READ));
    const canPersons = computed(() => options.has(PERMISSIONS.PERSONS_READ));
    const suppliers = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list(
                { kind: 'suppliers', resource: options.resource, search, page, capture: true },
                signal,
            ),
        computed(() => !document && !isReadOnly && canSuppliers.value),
    );
    const persons = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list(
                { kind: 'persons', resource: options.resource, search, page },
                signal,
            ),
        computed(() => !isReadOnly && canPersons.value),
    );
    const supplier = useSelectedOption(
        suppliers.items,
        () => form.values.supplierId,
        () =>
            document
                ? { id: document.supplierId, title: document.supplierName, data: {} }
                : canSuppliers.value
                  ? draftOption(restored?.selections?.supplierId)
                  : undefined,
    );
    const receiver = useSelectedOption(
        persons.items,
        () => form.values.receivedById,
        () =>
            canPersons.value && restored?.selections?.receivedById?.id === form.values.receivedById
                ? draftOption(restored.selections.receivedById)
                : document
                  ? { id: document.receivedById, title: document.receivedByName, data: {} }
                  : undefined,
    );
    watch(
        () => form.values.supplierId,
        () => {
            if (document) return;

            if (draft) draft.line.value = undefined;

            form.setFieldValue('details', [], false);
            form.setFieldValue('receivedById', '', false);
            form.setFieldError('details', undefined);
        },
        { flush: 'sync' },
    );

    const selectCreatedSupplier = (item: LookupItem) => {
        if (record.isDisposed() || isReadOnly || document) return;

        if (item.isDisabled) {
            record.message.value =
                'El proveedor se registró como inactivo. Actívalo antes de capturar una compra.';
            void suppliers.refresh();
            return;
        }

        supplier.value = item;
        update('supplierId', item.id);
        void suppliers.refresh('');
    };

    const addDetail = (line: PurchaseDetail) => update('details', [...form.values.details, line]);

    const removeDetail = (id: string) =>
        update(
            'details',
            form.values.details.filter((row) => row.id !== id),
        );

    const totals = computed(() =>
        calculatePurchaseTotals([...(document?.details ?? []), ...form.values.details], {
            includeCanceled: document?.status === GOODS_RECEIPT_STATUS_NAMES.CANCELED,
        }),
    );
    const target = options.target;
    if (!isReadOnly)
        draft?.track(() => ({
            values: { ...form.values },
            selections: {
                supplierId: draftOption(supplier.value),
                receivedById: draftOption(receiver.value),
            },
        }));

    const submit =
        target.action === 'view'
            ? () => undefined
            : record.handleSubmit((values, signal) =>
                  purchaseService.save(
                      {
                          resource: options.resource,
                          target,
                          payload: mapPurchaseFormToRequest(values, document),
                          signal,
                      },
                      write &&
                          ((request, activeSignal) =>
                              write(request, activeSignal, draft?.flush(true))),
                  ),
              );

    return {
        ...record,
        update,
        values: form.values,
        errors: form.errors,
        isReadOnly,
        suppliers,
        persons,
        supplier,
        receiverSeed: receiver,
        canSuppliers,
        canPersons,
        selectCreatedSupplier,
        addDetail,
        removeDetail,
        totals,
        submit,
    };
};
