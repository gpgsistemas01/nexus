import { createMaterialGoodsReceipt, findAllMaterialGoodsReceipts, updateMaterialGoodsReceipt, cancelMaterialGoodsReceiptDetailLine, correctMaterialGoodsReceiptDetailLine } from '../../../../../services/warehouse/goodsReceipts/materials/materialGoodsReceiptService.js';
import { buildReadHandler, buildListHandler, buildRegisterHandler, buildEditHandler, buildCorrectionHandler, buildCancellationHandler } from '../shared/goodsReceiptHandlers.js';

export const getMaterialGoodsReceipt = buildReadHandler(findAllMaterialGoodsReceipts);
export const getAllMaterialGoodsReceipts = buildListHandler(findAllMaterialGoodsReceipts);
export const registerMaterialGoodsReceipt = buildRegisterHandler({
    createGoodsReceipt: createMaterialGoodsReceipt
});
export const editMaterialGoodsReceipt = buildEditHandler({
    updateGoodsReceipt: updateMaterialGoodsReceipt
});
export const correctMaterialGoodsReceiptDetail = buildCorrectionHandler({
    correctGoodsReceiptDetail: correctMaterialGoodsReceiptDetailLine
});
export const cancelMaterialGoodsReceiptDetail = buildCancellationHandler({
    cancelGoodsReceiptDetail: cancelMaterialGoodsReceiptDetailLine
});
