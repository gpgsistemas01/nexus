import { getDocumentOperation } from '../../documentOperation.js';
import { createGoodsReceiptDtoForCorrection, createGoodsReceiptDtoForEdit, createGoodsReceiptDtoForRegister } from '../../../../../dtos/goodsReceiptDTO.js';
import { successCodeMessages } from '../../../../../shared/constants/apiSuccessCodes.js';
import { getDataTableOrder, getDataTablePaging, getDataTableSearch, getDocumentItemId } from '../../../../../utils/requestQueryUtils.js';
import { sanitizeEmptyStrings } from '../../../../../utils/formattersUtils.js';

import { buildDocumentReadHandler } from '../../documentReadHandler.js';
import { GoodsReceiptNotFound } from '../../../../../errors/warehouse/goodsReceiptError.js';

export const buildReadHandler = findDocuments => buildDocumentReadHandler({ findDocuments, dataKey: 'goodsReceipt', NotFound: GoodsReceiptNotFound });

export const buildListHandler = findGoodsReceipts => async (req, res) => {
    const { skip, take } = getDataTablePaging(req.query);
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns: ['referenceNumber', 'receptionDate', 'supplierName', 'invoice', null],
        defaultDirection: 'desc'
    });
    const result = await findGoodsReceipts({
        includeDetails: false,
        skip,
        take,
        search: getDataTableSearch(req.query),
        startDate: req.query.startDate || '',
        endDate: req.query.endDate || '',
        supplierId: req.query.supplierId || '',
        personId: req.query.personId || '',
        itemId: getDocumentItemId(req.query),
        orderBy,
        orderDir
    });

    return res.status(200).json(result);
};

export const buildRegisterHandler = ({ createGoodsReceipt }) => async (req, res) => {
    const goodsReceiptDto = sanitizeEmptyStrings(createGoodsReceiptDtoForRegister(req.body));
    const goodsReceipt = await createGoodsReceipt({ goodsReceiptDto, ...getDocumentOperation(req, res) });

    return res.status(200).json({
        goodsReceipt,
        code: successCodeMessages.CREATED_GOODS_RECEIPT
    });
};

export const buildEditHandler = ({ updateGoodsReceipt }) => async (req, res) => {
    const goodsReceiptDto = sanitizeEmptyStrings(createGoodsReceiptDtoForEdit(req.body));
    const goodsReceipt = await updateGoodsReceipt({
        ...getDocumentOperation(req, res),
        id: req.params.id,
        goodsReceiptDto: {
            ...goodsReceiptDto,
            userId: req.user.id
        }
    });

    return res.status(200).json({
        goodsReceipt,
        code: successCodeMessages.UPDATED_GOODS_RECEIPT
    });
};

export const buildCorrectionHandler = ({ correctGoodsReceiptDetail }) => async (req, res) => {
    const correctionDto = sanitizeEmptyStrings(createGoodsReceiptDtoForCorrection(req.body));
    const correction = await correctGoodsReceiptDetail({
        id: req.params.id,
        detailId: req.params.detailId,
        correctionDto,
        userId: req.user.id
    });

    return res.status(200).json({
        correction,
        code: successCodeMessages.UPDATED_GOODS_RECEIPT
    });
};

export const buildCancellationHandler = ({ cancelGoodsReceiptDetail }) => async (req, res) => {
    const correction = await cancelGoodsReceiptDetail({
        id: req.params.id,
        detailId: req.params.detailId,
        userId: req.user.id
    });

    return res.status(200).json({
        correction,
        code: successCodeMessages.UPDATED_GOODS_RECEIPT
    });
};
