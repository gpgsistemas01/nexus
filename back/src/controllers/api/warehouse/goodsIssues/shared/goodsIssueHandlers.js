import { getDocumentOperation } from '../../documentOperation.js';
import {
    createGoodsIssueDetailsDtoForEdit,
    createGoodsIssueDtoForEdit,
    createGoodsIssueDtoForRegister,
    createGoodsIssueDtoForReturn,
    createGoodsIssueHeaderDtoForEdit,
    createGoodsIssueItemsDto
} from "../../../../../dtos/goodsIssueDTO.js";
import { canReadCosts, presentIssueDocument, presentIssueReturn } from '../../../../../dtos/issueDTO.js';
import { successCodeMessages } from "../../../../../shared/constants/apiSuccessCodes.js";
import { sanitizeEmptyStrings } from '../../../../../utils/formattersUtils.js';
import { getIssueDataTableQuery } from '../../../../../utils/issueQueryUtils.js';

import { buildDocumentReadHandler } from '../../documentReadHandler.js';
import { GoodsIssueNotFound } from '../../../../../errors/warehouse/goodsIssueError.js';

export const buildReadHandler = findDocuments => buildDocumentReadHandler({
    findDocuments, dataKey: 'goodsIssue', NotFound: GoodsIssueNotFound, present: presentIssueDocument,
    getReadOptions: user => ({ includeCosts: canReadCosts(user) })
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

export const buildRegisterHandler = createGoodsIssue => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDtoForRegister(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const goodsIssue = await createGoodsIssue({
        ...getDocumentOperation(req, res),
        accesses: req.user?.accesses,
        userId: req.user?.id,
        goodsIssueDto: sanitizedGoodsIssueDto
    });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.CREATED_GOODS_ISSUE
    });
};

export const buildEditHandler = updateGoodsIssue => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDtoForEdit(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const goodsIssue = await updateGoodsIssue({
        ...getDocumentOperation(req, res),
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
        ...getDocumentOperation(req, res),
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
        ...getDocumentOperation(req, res),
        accesses: req.user?.accesses,
        goodsIssueDto: sanitizedGoodsIssueDto,
        id: req.params.id
    });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};

export const buildDetailsHandler = ({ updateGoodsIssueDetails }) => async (req, res) => {

    const goodsIssueDto = createGoodsIssueDetailsDtoForEdit(req.body);
    const sanitizedGoodsIssueDto = sanitizeEmptyStrings(goodsIssueDto);

    const goodsIssue = await updateGoodsIssueDetails({
        ...getDocumentOperation(req, res),
        userId: req.user?.id,
        goodsIssueDto: sanitizedGoodsIssueDto,
        id: req.params.id
    });

    return res.status(200).json({
        goodsIssue: presentIssueDocument(goodsIssue, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};

export const buildReturnHandler = ({ returnGoodsIssueDetail }) => async (req, res) => {

    const returnDto = createGoodsIssueDtoForReturn(req.body);
    const sanitizedReturnDto = sanitizeEmptyStrings(returnDto);

    const goodsIssueReturn = await returnGoodsIssueDetail({
        ...getDocumentOperation(req, res),
        id: req.params.id,
        detailId: req.params.detailId,
        returnDto: sanitizedReturnDto,
        userId: req.user.id
    });

    return res.status(200).json({
        goodsIssueReturn: presentIssueReturn(goodsIssueReturn, req.user),
        code: successCodeMessages.UPDATED_GOODS_ISSUE
    });
};
