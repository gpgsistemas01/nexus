import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useForm } from 'vee-validate';
import { addGoodsReceiptMaterialValidation } from '@nexus/form-validation';
import { isSquareMeterUnitMeasure } from '@nexus/waste-measurements';
import { usesAutomaticTotalCost } from '@nexus/purchase-calculations';
import { getPieceQuantityError } from '@nexus/piece-quantity';
import { getLookupArticle, getLookupPresentation } from '../../../shared/utils/articleOptions.js';
import { useFormInteraction } from '../../../shared/composables/useFormInteraction.js';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { draftOption, restoreDraftValues } from '../../../shared/composables/useDocumentDraft.js';
import type { DetailDraftSnapshot } from '../../../shared/composables/useDocumentDraft.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import type { LookupItem } from '../../../shared/lookup.js';
import { purchaseLookupService } from '../services/purchaseLookupService.js';
import { createPurchaseDetailDraft } from '../purchaseDetails.js';
import type { PurchaseResource, PurchaseDetail } from '../purchase.js';

export const usePurchaseLineEntry = (options: {
    resource: PurchaseResource;
    canRead: boolean;
    initialDraft?: DetailDraftSnapshot;
    isDisabled: () => boolean;
    onAdded: (line: PurchaseDetail) => void;
}) => {
    type Field = 'materialId' | 'quantity' | 'costPerUnitType';
    const manualCostIsTotal = ref(options.initialDraft?.costIsTotal === true);
    const costTotalByArea = ref(options.initialDraft?.costTotalByArea === true);
    let isDisposed = false;
    onBeforeUnmount(() => {
        isDisposed = true;
    });
    const rules = addGoodsReceiptMaterialValidation;
    const form = useForm<Record<Field, string>>({
        initialValues: restoreDraftValues(
            { materialId: '', quantity: '', costPerUnitType: '' },
            options.initialDraft?.values,
        ),
        validateOnMount: false,
        validationSchema: Object.fromEntries(
            Object.entries(rules).map(([field, rule]) => [
                field,
                (value: unknown) =>
                    rule(value) ||
                    (field === 'quantity'
                        ? getPieceQuantityError(value, getLookupPresentation(item.value))
                        : null) ||
                    true,
            ]),
        ),
    });
    for (const field of Object.keys(rules) as Field[])
        form.defineField(field, { validateOnModelUpdate: false });
    const items = useRemoteLookup(
        (search, page, signal) =>
            purchaseLookupService.list(
                {
                    kind: 'items',
                    resource: options.resource,
                    search,
                    page,
                },
                signal,
            ),
        computed(() => options.canRead),
    );
    const restoredOption = ref(
        options.canRead ? draftOption(options.initialDraft?.selected, true) : undefined,
    );
    const item = useSelectedOption(
        items.items,
        () => form.values.materialId,
        () => restoredOption.value,
    );
    watch(
        () => form.values.materialId,
        (id) => {
            if (id !== restoredOption.value?.id) restoredOption.value = undefined;
        },
    );
    const canCostByArea = computed(() => {
        const article = getLookupArticle(item.value);
        const unit = (article.unitMeasure ?? undefined) as
            { name?: string; symbol?: string } | undefined;
        return (
            isSquareMeterUnitMeasure(unit) && Number(article.base) > 0 && Number(article.height) > 0
        );
    });
    const automaticTotalCost = computed(() => usesAutomaticTotalCost(getLookupArticle(item.value)));
    const costIsTotal = computed({
        get: () => automaticTotalCost.value || manualCostIsTotal.value,
        set: (value: boolean) => {
            manualCostIsTotal.value = value;
        },
    });
    const interaction = useFormInteraction<Field, string>(form, {
        isDisabled: () =>
            !options.canRead || options.isDisabled() || isDisposed || form.isSubmitting.value,
        onChange: () => {},
    });

    const selectCreatedItem = (created: LookupItem) => {
        if (options.isDisabled() || isDisposed) return;

        if (created.isDisabled) {
            form.setFieldError(
                'materialId',
                'El artículo se registró como inactivo. Actívalo antes de agregarlo a una compra.',
            );
            void items.refresh();
            return;
        }

        item.value = created;
        interaction.update('materialId', created.id);
        void items.refresh('');
    };

    const selectScannedItem = (scanned: LookupItem) => {
        if (!options.canRead || options.isDisabled() || isDisposed || scanned.isDisabled) return;

        if (form.values.materialId !== scanned.id) {
            form.resetForm();
            manualCostIsTotal.value = false;
            costTotalByArea.value = false;
        }

        item.value = scanned;
        interaction.update('materialId', scanned.id);
    };

    const validated = form.handleSubmit((values) => {
        if (options.isDisabled() || isDisposed || !item.value || item.value.isDisabled) return;

        options.onAdded(
            createPurchaseDetailDraft(
                item.value,
                Number(values.quantity),
                Number(values.costPerUnitType),
                costIsTotal.value,
                costIsTotal.value && canCostByArea.value && costTotalByArea.value,
            ),
        );
        form.resetForm();
        costIsTotal.value = false;
        costTotalByArea.value = false;
        items.updateSearch('');
    });

    const add = () => {
        if (options.canRead && !options.isDisabled() && !isDisposed && !form.isSubmitting.value)
            return validated();
    };

    return {
        ...interaction,
        values: form.values,
        errors: form.errors,
        items,
        item,
        selectCreatedItem,
        selectScannedItem,
        costIsTotal,
        manualCostIsTotal,
        costTotalByArea,
        canCostByArea,
        automaticTotalCost,
        add,
    };
};
