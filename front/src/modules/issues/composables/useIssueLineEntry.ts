import { computed, ref, watch } from 'vue';
import { getPieceQuantityError } from '@nexus/piece-quantity';
import { getFixedUnitPresentationUnit, isRollPresentation } from '@nexus/waste-measurements';
import { getLookupArticle, getLookupPresentation } from '../../../shared/utils/articleOptions.js';
import { useForm } from 'vee-validate';
import {
    addGoodsIssueMaterialValidation,
    addWasteIssueDetailValidation,
} from '@nexus/form-validation';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { useFormInteraction } from '../../../shared/composables/useFormInteraction.js';
import { issueLookupService } from '../services/issueLookupService.js';
import { createIssueDetailDraft } from '../issueDetails.js';
import type { IssueResource, IssueDetail } from '../issue.js';

export const useIssueLineEntry = (options: {
    resource: IssueResource;
    isDisabled: () => boolean;
    canRead: () => boolean;
    onlyInStock?: boolean;
    isWarehouse: () => boolean;
    onAdd: (line: IssueDetail) => void;
}) => {
    const usePresentation = ref(false);
    const isEnabled = computed(() => options.canRead() && !options.isDisabled());
    const items = useRemoteLookup(
        (search, page, signal) =>
            issueLookupService.list(
                {
                    kind: 'items',
                    resource: options.resource,
                    search,
                    page,
                    filters: options.onlyInStock ? { onlyInStock: 'true' } : undefined,
                },
                signal,
            ),
        isEnabled,
    );
    const form = useForm({
        initialValues: { itemId: '', quantity: '' },
        validateOnMount: false,
        validationSchema: {
            itemId: () =>
                (selected.value && !selected.value.isDisabled) || 'Seleccione un artículo activo.',
            quantity: (value: string) =>
                (options.resource === 'wastes'
                    ? addWasteIssueDetailValidation.quantity(value)
                    : addGoodsIssueMaterialValidation.quantity(value)) ||
                getPieceQuantityError(value, presentation.value) ||
                (isStrip.value && (!(rollBase.value > 0) || Number(value) > rollLength.value)
                    ? 'La tira debe caber en el rollo seleccionado.'
                    : false) ||
                (isRoll.value && !isStrip.value && !Number.isInteger(Number(value))
                    ? 'Capture una cantidad entera de rollos completos.'
                    : false) ||
                true,
        },
    });
    form.defineField('itemId', { validateOnModelUpdate: false });
    form.defineField('quantity', { validateOnModelUpdate: false });
    const selected = useSelectedOption(items.items, () => form.values.itemId);
    const presentation = computed(() => getLookupPresentation(selected.value));
    const isRoll = computed(
        () => options.resource === 'materials' && isRollPresentation(presentation.value),
    );
    const directUnit = computed(() =>
        options.resource === 'wastes'
            ? ''
            : getFixedUnitPresentationUnit({ name: presentation.value }),
    );
    const isStrip = computed(() => isRoll.value && usePresentation.value);
    const canEnterQuantity = computed(
        () => !directUnit.value || options.isWarehouse() || usePresentation.value,
    );
    const material = computed(() => getLookupArticle(selected.value));
    const rollBase = computed(() => Number(material.value.base ?? 0));
    const rollLength = computed(() => Number(material.value.height ?? 0));

    const setPresentation = (value: boolean) => {
        usePresentation.value = value;
        form.resetField('quantity', { value: '' });
    };

    watch(
        () => form.values.itemId,
        () => setPresentation(false),
        { flush: 'sync' },
    );
    const interaction = useFormInteraction(form, {
        isDisabled: () => !isEnabled.value,
        onChange: () => {},
    });
    const validated = form.handleSubmit((values) => {
        if (!isEnabled.value || !selected.value || selected.value.isDisabled) return;

        options.onAdd(
            createIssueDetailDraft(
                selected.value,
                Number(values.quantity),
                options.resource,
                isStrip.value,
            ),
        );

        if (isStrip.value) {
            form.resetField('quantity', { value: '' });
            return;
        }

        form.resetForm();
        items.updateSearch('');
    });

    const add = () => {
        if (isEnabled.value && canEnterQuantity.value) return validated();
    };

    return {
        ...interaction,
        values: form.values,
        errors: form.errors,
        selected,
        items,
        add,
        presentation,
        isRoll,
        isStrip,
        directUnit,
        rollBase,
        rollLength,
        usePresentation,
        setPresentation,
        canEnterQuantity,
    };
};
