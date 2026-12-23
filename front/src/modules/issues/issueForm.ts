import { formatDateTimeInputInTimeZone } from '@nexus/date-time';
import { getPieceQuantityError } from '@nexus/piece-quantity';
import {
    goodsIssueValidation,
    consumableIssueValidation,
    wasteIssueValidation,
    issueHeaderValidation,
    issueProjectQuantityDetailsValidation,
    validateIssueSupplyQuantity,
} from '@nexus/form-validation';
import { getIssueDetailsToSupply } from './issueDetails.js';
import { getIssuePendingQuantity } from './issueRules.js';
import { mapIssueFormToRequest } from './mappers/issueRequestMapper.js';
import type {
    IssueDocument,
    IssueValues,
    IssueResource,
    IssueMode,
    IssueFilters,
} from './issue.js';

export const createInitialIssueValues = (document?: IssueDocument): IssueValues => ({
    requesterType: document?.externalIssueProviderId ? 'external' : 'internal',
    externalIssueProviderId: document?.externalIssueProviderId ?? '',
    clientId: document?.clientId ?? '',
    advisorId: document?.advisorId ?? '',
    departmentId: document?.departmentId ?? '',
    requesterId: document?.requesterId ?? '',
    projectNumber: document?.projectNumber ?? '',
    requestDate: formatDateTimeInputInTimeZone(document?.requestDate ?? new Date().toISOString()),
    observations: document?.observations ?? '',
    details: document?.details.map((row) => ({ ...row })) ?? [],
});

export const emptyIssueFilters = (): IssueFilters => ({
    startDate: '',
    endDate: '',
    clientId: '',
    departmentId: '',
    personId: '',
    itemId: '',
    fulfillmentStatusId: '',
    observationsSearch: '',
});

export const createIssueValidationSchema = (options: {
    resource: IssueResource;
    mode: IssueMode;
    getValues: () => IssueValues;
    willSupplyOnCreate?: () => boolean;
    persistedIds?: ReadonlySet<string>;
}) => {
    const { resource, mode, getValues } = options;
    if (mode === 'view' || mode === 'return') return {};

    const issueValidation = {
        materials: goodsIssueValidation,
        consumables: consumableIssueValidation,
        wastes: wasteIssueValidation,
    }[resource];

    if (mode === 'append') {
        const rule = issueValidation.details;
        return {
            details: () => rule(mapIssueFormToRequest(getValues(), resource, mode).details) || true,
        };
    }

    if (mode === 'supply')
        return {
            details: () => {
                const details = getIssueDetailsToSupply(getValues().details);
                if (!details.length) return 'Seleccione al menos un detalle pendiente por surtir.';

                for (const detail of details) {
                    const quantityError =
                        validateIssueSupplyQuantity(detail.quantityToSupply) ||
                        getPieceQuantityError(detail.quantityToSupply, detail.presentation);
                    if (quantityError) return `${detail.name}: Cantidad a surtir: ${quantityError}`;

                    if (Number(detail.quantityToSupply) > getIssuePendingQuantity(detail))
                        return `${detail.name}: La cantidad a surtir no puede superar el saldo pendiente.`;

                    const error = issueProjectQuantityDetailsValidation.projectConvertedQuantity(
                        detail.projectConvertedQuantity,
                    );
                    if (error) return `${detail.name}: ${error}`;
                }

                return true;
            },
        };

    const rules = (mode === 'header' ? issueHeaderValidation : issueValidation) as Record<
        string,
        (value: unknown) => string | null
    >;
    return Object.fromEntries(
        Object.entries(rules).map(([field, rule]) => [
            field,
            () => {
                const values = getValues();
                if (field === 'requesterId' && values.requesterType === 'external') return true;

                if (field === 'externalIssueProviderId' && values.requesterType === 'internal')
                    return true;

                if (field === 'details' && mode === 'edit') {
                    if (!values.details.some((detail) => !detail.isCanceled))
                        return 'La salida debe conservar al menos una partida.';

                    const drafts = values.details.filter(
                        ({ id }) => !options.persistedIds?.has(id),
                    );
                    if (!drafts.length) return true;

                    return (
                        rule(
                            mapIssueFormToRequest({ ...values, details: drafts }, resource, mode)
                                .details,
                        ) || true
                    );
                }

                const request = mapIssueFormToRequest(values, resource, mode);
                const error = rule(field === 'requestDate' ? values.requestDate : request[field]);
                if (error) return error;

                if (field === 'details' && mode === 'create' && options.willSupplyOnCreate?.()) {
                    for (const detail of values.details) {
                        if (detail.projectConvertedQuantity === '') continue;

                        const projectError =
                            issueProjectQuantityDetailsValidation.projectConvertedQuantity(
                                detail.projectConvertedQuantity,
                            );
                        if (projectError)
                            return `${detail.name}: Cantidad de proyecto: ${projectError}`;
                    }
                }

                return true;
            },
        ]),
    );
};
