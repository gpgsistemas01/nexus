import {
    createGoodsIssueDetailsDtoForEdit,
    createGoodsIssueDtoForEdit,
    createGoodsIssueDtoForRegister,
    createGoodsIssueDtoForReturn,
    createGoodsIssueHeaderDtoForEdit,
    createGoodsIssueItemsDto
} from "../../../../../dtos/goodsIssueDTO.js";
import { presentIssueDocument, presentIssueReturn } from '../../../../../dtos/issueDTO.js';
import { successCodeMessages } from "../../../../../shared/constants/apiSuccessCodes.js";
import { FULFILLMENT_STATUS_NAMES } from '../../../../../shared/constants/fulfillmentStatuses.js';
import { sanitizeEmptyStrings } from '../../../../../utils/formattersUtils.js';
import { emitInventoryUpdated } from "../../../../../utils/socketUtils.js";
import { getIssueDataTableQuery } from '../../../../../utils/issueQueryUtils.js';

import { buildDocumentReadHandler } from '../../documentReadHandler.js';
import { GoodsIssueNotFound } from '../../../../../errors/warehouse/goodsIssueError.js';

export const buildReadHandler = findDocuments => buildDocumentReadHandler({
    findDocuments, dataKey: 'goodsIssue', NotFound: GoodsIssueNotFound, present: presentIssueDocument
});

const DATATABLE_COLUMNS = ['referenceNumber', 'requestDate', 'departmentName', 'projectNumber', 'clientName', null, null];

export const buildListHandler = findAllGoodsIssues => async (req, res) => {
    const query = getIssueDataTableQuery({
        query: req.query,
        columns: DATATABLE_COLUMNS
    });

    const result = await findAllGoodsIssues({
        includeDetails: false,
        includeReturnCondition: true,
        ...query,
        accesses: req.user?.accesses
    });

    return res.status(200).json(result);
};

export const buildRegisterHandler = (createGoodsIssue, inventoryContext) => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDtoForRegister(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const { wasteStockUpdated, ...goodsIssue } = await createGoodsIssue({
        accesses: req.user?.accesses,
        userId: req.user?.id,
        goodsIssueDto: sanitizedGoodsIssueDto
    });

    if (goodsIssue.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.COMPLETE) {
        emitInventoryUpdated({ context: inventoryContext, source: 'goods-issue-supplied' });
    }
    if (wasteStockUpdated) emitInventoryUpdated({ context: 'waste', source: 'goods-issue-supplied' });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.CREATED_GOODS_ISSUE
    });
};

export const buildEditHandler = updateGoodsIssue => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDtoForEdit(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const goodsIssue = await updateGoodsIssue({
        accesses: req.user?.accesses,
        goodsIssueDto: sanitizedGoodsIssueDto,
        id: req.params.id
    });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};

export const buildAppendHandler = appendDetails => async (req, res) => {
    await appendDetails({
        accesses: req.user?.accesses,
        id: req.params.id,
        details: createGoodsIssueItemsDto(req.body.details)
    });
    return res.status(200).json({ code: successCodeMessages.UPDATED_GOODS_ISSUE });
};

export const buildHeaderHandler = updateGoodsIssueHeader => async (req, res) => {

    const goodsIssueDto = createGoodsIssueHeaderDtoForEdit(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const goodsIssue = await updateGoodsIssueHeader({
        accesses: req.user?.accesses,
        goodsIssueDto: sanitizedGoodsIssueDto,
        id: req.params.id
    });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};

export const buildDetailsHandler = ({ updateGoodsIssueDetails, inventoryContext }) => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDetailsDtoForEdit(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const { wasteStockUpdated, ...goodsIssue } = await updateGoodsIssueDetails({
        userId: req.user?.id,
        goodsIssueDto: sanitizedGoodsIssueDto,
        id: req.params.id
    });

    emitInventoryUpdated({ context: inventoryContext, source: 'goods-issue-supplied' });
    if (wasteStockUpdated) emitInventoryUpdated({ context: 'waste', source: 'goods-issue-supplied' });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};

export const buildReturnHandler = ({ returnGoodsIssueDetail, inventoryContext }) => async (req, res) => {

    const returnDto = createGoodsIssueDtoForReturn(req.body);
    const sanitizedReturnDto = sanitizeEmptyStrings(returnDto);

    const goodsIssueReturn = await returnGoodsIssueDetail({
        id: req.params.id,
        detailId: req.params.detailId,
        returnDto: sanitizedReturnDto,
        userId: req.user.id
    });

    emitInventoryUpdated({ context: inventoryContext, source: 'goods-issue-return-created' });

    return res.status(200).json({
        goodsIssueReturn: presentIssueReturn(goodsIssueReturn, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};
