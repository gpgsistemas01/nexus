import { FULFILLMENT_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';

const FLOAT_EPSILON = 0.000001;

export const resolveGoodsIssueDetailFulfillmentStatusName = (detail = {}) => {
    const suppliedQuantity = Number(detail.suppliedQuantity ?? 0);
    if (detail.isSupplied) return FULFILLMENT_STATUS_NAMES.COMPLETE;

    return suppliedQuantity > FLOAT_EPSILON
        ? FULFILLMENT_STATUS_NAMES.PARTIAL
        : FULFILLMENT_STATUS_NAMES.PENDING;
};
