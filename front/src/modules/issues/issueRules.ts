import { roundTo } from '@nexus/numbers';
import { getFixedUnitPresentationUnit, isRollPresentation } from '@nexus/waste-measurements';
import {
    canReturnFromFulfillmentStatus,
    FULFILLMENT_STATUS_NAMES,
    GOODS_ISSUE_STATUS_NAMES,
} from '@nexus/issue-statuses';
import type { IssueRow, IssueDetail, IssueTarget, IssueWriteTarget } from './issue.js';

const isActiveIssue = (row: IssueRow) =>
    row.status === GOODS_ISSUE_STATUS_NAMES.APPROVED &&
    row.fulfillmentStatus !== FULFILLMENT_STATUS_NAMES.CANCELED;

export const canEditIssue = (row: IssueRow) => isActiveIssue(row) && !row.historicalDelivery;

export const canAppendIssueDetails = (row: IssueRow) =>
    canEditIssue(row) && row.fulfillmentStatus === FULFILLMENT_STATUS_NAMES.COMPLETE;

export const resolveIssueEditMode = (row: IssueRow): 'view' | 'edit' =>
    canEditIssue(row) ? 'edit' : 'view';

export const canRemoveIssueDetail = (row: IssueDetail) =>
    !row.isCanceled && !row.isOriginallySupplied && row.suppliedQuantity === 0;

export const canSupplyIssue = (row: IssueRow) =>
    canEditIssue(row) &&
    (row.fulfillmentStatus === FULFILLMENT_STATUS_NAMES.PENDING ||
        row.fulfillmentStatus === FULFILLMENT_STATUS_NAMES.PARTIAL);

export const canReturnIssue = (row: IssueRow) =>
    isActiveIssue(row) && canReturnFromFulfillmentStatus(row.fulfillmentStatus);

export const getIssueReturnableQuantity = (row: IssueDetail) =>
    roundTo(row.suppliedQuantity - row.returnedQuantity);

export const canReturnIssueDetail = (row: IssueDetail) =>
    !row.isCanceled && getIssueReturnableQuantity(row) > 0;

export const getIssuePendingQuantity = (row: IssueDetail) =>
    roundTo(row.quantity - row.suppliedQuantity);

export const getIssueDetailDeliveryState = (row: IssueDetail) => {
    if (row.isCanceled || row.suppliedQuantity <= 0) return '';

    if (
        row.fulfillmentStatus === FULFILLMENT_STATUS_NAMES.COMPLETE ||
        row.isOriginallySupplied ||
        getIssuePendingQuantity(row) <= 0
    ) {
        return FULFILLMENT_STATUS_NAMES.COMPLETE;
    }

    return FULFILLMENT_STATUS_NAMES.PARTIAL;
};

export const getIssueQuantityUnit = (row: IssueDetail, quantity: number) => {
    if (row.rollGroup != null) return 'm lineales';

    if (isRollPresentation(row.presentation)) return quantity === 1 ? 'rollo' : 'rollos';

    return getFixedUnitPresentationUnit({ name: row.presentation });
};

export const isIssueWriteTarget = (target: IssueTarget): target is IssueWriteTarget =>
    target.mode === 'create' ||
    target.mode === 'edit' ||
    target.mode === 'header' ||
    target.mode === 'append' ||
    target.mode === 'supply';
