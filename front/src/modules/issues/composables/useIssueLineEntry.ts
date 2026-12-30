import { computed, ref, watch } from 'vue';
import { getPieceQuantityError } from '@nexus/piece-quantity';
import {
    getFixedUnitPresentationUnit,
    isRollPresentation,
    isSquareMeterUnitMeasure,
} from '@nexus/waste-measurements';
import { getLookupArticle, getLookupPresentation } from '../../../shared/utils/articleOptions.js';
import { useForm } from 'vee-validate';
import {
    addGoodsIssueMaterialValidation,
    addWasteIssueDetailValidation,
} from '@nexus/form-validation';
import { useRemoteLookup } from '../../../shared/composables/useRemoteLookup.js';
import { useVisibleRefresh } from '../../../shared/composables/useVisibleRefresh.js';
import { draftOption, restoreDraftValues } from '../../../shared/composables/useDocumentDraft.js';
import type { DetailDraftSnapshot } from '../../../shared/composables/useDocumentDraft.js';
import { useSelectedOption } from '../../../shared/composables/useSelectedOption.js';
import { useFormInteraction } from '../../../shared/composables/useFormInteraction.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import { issueLookupService } from '../services/issueLookupService.js';
import { createIssueDetailDraft } from '../issueDetails.js';
import type { IssueResource, IssueDetail } from '../issue.js';

export const useIssueLineEntry = (options: {
    resource: IssueResource;
    isDisabled: () => boolean;
    canRead: () => boolean;
    onlyInStock?: boolean;
    initialDraft?: DetailDraftSnapshot;
    isWarehouse: () => boolean;
    onAdd: (line: IssueDetail) => void;
}) => {
    const usePresentation = ref(options.initialDraft?.stripOrDirect === true);
    const isMenuOpen = ref(false);
    const isEnabled = computed(() => options.canRead() && !options.isDisabled());
    let lastAttemptAt = -Infinity;
    const items = useRemoteLookup((search, page, signal) => {
        lastAttemptAt = Date.now();
        return issueLookupService.list(
            {
                kind: 'items',
                resource: options.resource,
                search,
                page,
                showStock: true,
                filters: options.onlyInStock ? { onlyInStock: 'true' } : undefined,
            },
            signal,
        );
    }, isEnabled);
    useVisibleRefresh({
        active: isMenuOpen,
        refresh: items.refreshLoaded,
        lastAttemptAt: () => lastAttemptAt,
        canRefresh: () => isEnabled.value && !items.isLoading.value,
    });

    const setMenuOpen = (open: boolean) => {
        isMenuOpen.value = open;
    };

    const searchItems = (value: string, opened = false) => {
        if (!opened) return items.updateSearch(value);

        if (items.search.value !== value) {
            void items.refresh(value);
            return;
        }

        if (items.isLoading.value) return;

        if (items.items.value.length > 0) void items.refreshLoaded();
        else void items.refresh(value);
    };

    const form = useForm({
        initialValues: restoreDraftValues(
            { itemId: '', quantity: '' },
            options.initialDraft?.values,
        ),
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
    const restoredOption = ref(
        options.canRead() ? draftOption(options.initialDraft?.selected, true) : undefined,
    );
    const selected = useSelectedOption(
        items.items,
        () => form.values.itemId,
        () => restoredOption.value,
    );
    const presentation = computed(() => getLookupPresentation(selected.value));
    const isRoll = computed(
        () => options.resource !== 'consumables' && isRollPresentation(presentation.value),
    );
    const directUnit = computed(() =>
        options.resource === 'wastes'
            ? ''
            : getFixedUnitPresentationUnit({ name: presentation.value }),
    );
    const material = computed(() => getLookupArticle(selected.value));
    const canCutRoll = computed(() => {
        if (!isRoll.value || options.resource !== 'wastes') return isRoll.value;

        const { sourceMaterialId, unitMeasure, base, height } = material.value;
        return (
            !!sourceMaterialId &&
            Number(base) > 0 &&
            Number(height) > 0 &&
            isRecord(unitMeasure) &&
            isSquareMeterUnitMeasure({
                name: String(unitMeasure.name ?? ''),
                symbol: String(unitMeasure.symbol ?? ''),
            })
        );
    });
    const isStrip = computed(() => canCutRoll.value && usePresentation.value);
    const canEnterQuantity = computed(
        () => !directUnit.value || options.isWarehouse() || usePresentation.value,
    );
    const rollBase = computed(() => Number(material.value.base ?? 0));
    const rollLength = computed(() => Number(material.value.height ?? 0));

    const setPresentation = (value: boolean) => {
        usePresentation.value = value;
        form.resetField('quantity', { value: '' });
    };

    watch(
        () => form.values.itemId,
        (id) => {
            if (id !== restoredOption.value?.id) restoredOption.value = undefined;

            setPresentation(false);
        },
        { flush: 'sync' },
    );
    const { update } = useFormInteraction(form, {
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
    });

    const add = () => {
        if (isEnabled.value && canEnterQuantity.value) return validated();
    };

    return {
        update,
        values: form.values,
        errors: form.errors,
        selected,
        items,
        setMenuOpen,
        searchItems,
        add,
        presentation,
        isRoll,
        canCutRoll,
        isStrip,
        directUnit,
        rollBase,
        rollLength,
        usePresentation,
        setPresentation,
        canEnterQuantity,
    };
};
