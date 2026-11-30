export const FULFILLMENT_STATUS_NAMES = Object.freeze({
    PENDING: 'Pendiente',
    PARTIAL: 'Surtido parcial',
    COMPLETE: 'Surtido',
    CANCELED: 'Cancelado'
});

export const GOODS_ISSUE_STATUS_NAMES = Object.freeze({
    APPROVED: 'Aprobada',
    CANCELED: 'Cancelada'
});

export const canReturnFromFulfillmentStatus = status =>
    status === FULFILLMENT_STATUS_NAMES.PARTIAL || status === FULFILLMENT_STATUS_NAMES.COMPLETE;

export const ISSUE_RETURN_CONDITIONS = Object.freeze({
    NONE: 'Sin devolución',
    PARTIAL: 'Devolución parcial',
    TOTAL: 'Devolución total'
});
