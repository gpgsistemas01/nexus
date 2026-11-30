import { FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import { RecordVersionConflictError } from '../../../errors/concurrencyError.js';
import { HistoricalDeliveryError } from '../../../errors/warehouse/historicalDeliveryError.js';
import { IssueAppendDetailsConflict, IssueCanceledConflict, IssueDocumentEditConflict } from '../../../errors/inventory/issueError.js';

const FLOAT_EPSILON = 0.000001;

export const assertIssueNotCanceled = issue => {
    if (issue.status?.name === GOODS_ISSUE_STATUS_NAMES.CANCELED
        || issue.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.CANCELED) {
        throw new IssueCanceledConflict();
    }
};

export const assertIssueNotHistorical = issue => {
    if (issue.historicalDeliveryBatchId) {
        throw new HistoricalDeliveryError('CONFLICT', 'Las salidas regularizadas por entrega histórica se conservan para consulta y devolución física.');
    }
};

export const assertIssueCanAppendDetails = issue => {
    assertIssueNotHistorical(issue);
    assertIssueNotCanceled(issue);
    if (issue.status?.name !== GOODS_ISSUE_STATUS_NAMES.APPROVED
        || issue.fulfillmentStatus?.name !== FULFILLMENT_STATUS_NAMES.COMPLETE) {
        throw new IssueAppendDetailsConflict();
    }
};

const isDetailComplete = detail => (
    detail.isSupplied === true
    || Number(detail.suppliedQuantity ?? 0) >= Number(detail.quantity ?? 0) - FLOAT_EPSILON
);

const isDetailPartiallySupplied = detail => (
    Number(detail.suppliedQuantity ?? 0) > FLOAT_EPSILON
);

export const resolveIssueDetailFulfillmentStatus = detail => {
    if (isDetailComplete(detail)) return FULFILLMENT_STATUS_NAMES.COMPLETE;
    if (isDetailPartiallySupplied(detail)) return FULFILLMENT_STATUS_NAMES.PARTIAL;

    return FULFILLMENT_STATUS_NAMES.PENDING;
};

export const resolveIssueFulfillmentStatus = details => {
    let allComplete = true;
    let hasSuppliedQuantity = false;
    for (const detail of details) {
        allComplete &&= isDetailComplete(detail);
        hasSuppliedQuantity ||= detail.isSupplied === true || isDetailPartiallySupplied(detail);
        if (!allComplete && hasSuppliedQuantity) return FULFILLMENT_STATUS_NAMES.PARTIAL;
    }

    return allComplete ? FULFILLMENT_STATUS_NAMES.COMPLETE : FULFILLMENT_STATUS_NAMES.PENDING;
};

export const resolveIssueDocumentEdit = ({ issue, expectedUpdatedAt, removedDetailIds, addedDetails }) => {
    assertIssueNotCanceled(issue);
    if (issue.updatedAt.getTime() !== Date.parse(expectedUpdatedAt)) {
        throw new RecordVersionConflictError();
    }

    const activeDetails = issue.details.filter(detail => detail.fulfillmentStatus?.name !== FULFILLMENT_STATUS_NAMES.CANCELED);
    const removableIds = new Set(activeDetails
        .filter(detail => !detail.isSupplied && Number(detail.suppliedQuantity ?? 0) === 0)
        .map(detail => detail.id));
    if (removedDetailIds.some(id => !removableIds.has(id))) {
        throw new IssueDocumentEditConflict('Sólo se pueden quitar partidas sin surtir de esta salida.');
    }

    const removed = new Set(removedDetailIds);
    const retainedDetails = issue.details.filter(detail => !removed.has(detail.id));
    const resultingDetails = [
        ...activeDetails.filter(detail => !removed.has(detail.id)),
        ...addedDetails
    ];
    if (resultingDetails.length === 0) {
        throw new IssueDocumentEditConflict('La salida debe conservar al menos una partida.');
    }

    return { retainedDetails, fulfillmentStatus: resolveIssueFulfillmentStatus(resultingDetails) };
};
