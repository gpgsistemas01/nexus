import { createConsumableGoodsReceipt, findAllConsumableGoodsReceipts, updateConsumableGoodsReceipt, cancelConsumableGoodsReceiptDetailLine, correctConsumableGoodsReceiptDetailLine } from '../../../../../services/warehouse/goodsReceipts/consumables/consumableGoodsReceiptService.js';
import { buildReadHandler, buildListHandler, buildRegisterHandler, buildEditHandler, buildCorrectionHandler, buildCancellationHandler } from '../shared/goodsReceiptHandlers.js';

export const getConsumableGoodsReceipt = buildReadHandler(findAllConsumableGoodsReceipts);
export const getAllConsumableGoodsReceipts = buildListHandler(findAllConsumableGoodsReceipts);
export const registerConsumableGoodsReceipt = buildRegisterHandler({
    createGoodsReceipt: createConsumableGoodsReceipt
});
export const editConsumableGoodsReceipt = buildEditHandler({
    updateGoodsReceipt: updateConsumableGoodsReceipt
});
export const correctConsumableGoodsReceiptDetail = buildCorrectionHandler({
    correctGoodsReceiptDetail: correctConsumableGoodsReceiptDetailLine
});
export const cancelConsumableGoodsReceiptDetail = buildCancellationHandler({
    cancelGoodsReceiptDetail: cancelConsumableGoodsReceiptDetailLine
});
