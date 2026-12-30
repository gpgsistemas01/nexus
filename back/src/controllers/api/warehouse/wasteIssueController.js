import { getDocumentOperation } from './documentOperation.js';
import { updateWasteIssueDetails } from '../../../services/warehouse/wasteIssues/wasteIssueDetailService.js';
import {
    createWasteIssueDetailsDtoForEdit,
    createWasteIssueDtoForEdit,
    createWasteIssueDtoForRegister,
    createWasteIssueHeaderDtoForEdit,
    createWasteIssueDtoForReturn,
    createWasteIssueItemsDto
} from '../../../dtos/wasteIssueDTO.js';
import { presentIssueDocument, presentIssueReturn } from '../../../dtos/issueDTO.js';
import {
    createWasteIssue,
    appendWasteIssueDetails,
    findAllWasteIssues,
    updateWasteIssue,
    updateWasteIssueHeader
} from '../../../services/warehouse/wasteIssues/wasteIssueService.js';
import { returnWasteIssueDetail } from '../../../services/warehouse/wasteIssues/detailReturns/wasteIssueReturnService.js';
import { sanitizeEmptyStrings } from '../../../utils/formattersUtils.js';
import { successCodeMessages } from '../../../shared/constants/apiSuccessCodes.js';
import { getIssueDataTableQuery } from '../../../utils/issueQueryUtils.js';

import { buildDocumentReadHandler } from './documentReadHandler.js';
import { WasteIssueNotFound } from '../../../errors/warehouse/wasteIssueError.js';

export const getWasteIssue = buildDocumentReadHandler({
    findDocuments: findAllWasteIssues, dataKey: 'wasteIssue', NotFound: WasteIssueNotFound, present: presentIssueDocument
});

const DATATABLE_COLUMNS = [
    'referenceNumber',
    'requestDate',
    'departmentName',
    'projectNumber',
    'clientName',
    null,
    'observations',
    null
];

export const getAllWasteIssues = async (req, res) => {
    const query = getIssueDataTableQuery({
        query: req.query,
        columns: DATATABLE_COLUMNS
    });

    const result = await findAllWasteIssues({ ...query, includeDetails: false, includeReturnCondition: true,
        accesses: req.user?.accesses });

    return res.status(200).json(result);
};

export const registerWasteIssue = async (req, res) => {

    const wasteIssueDto = createWasteIssueDtoForRegister(req.body);
    const sanitizedWasteIssueDto = sanitizeEmptyStrings(wasteIssueDto);

    const wasteIssue = await createWasteIssue({
        ...getDocumentOperation(req, res, 201),
        accesses: req.user?.accesses,
        wasteIssueDto: sanitizedWasteIssueDto,
        userId: req.user.id
    });

    return res.status(201).json({
        wasteIssue: presentIssueDocument(wasteIssue, req.user),
        code: successCodeMessages.CREATED_WASTE_ISSUE
    });
};

export const editWasteIssue = async (req, res) => {

    const wasteIssueDto = createWasteIssueDtoForEdit(req.body);
    const sanitizedWasteIssueDto = sanitizeEmptyStrings(wasteIssueDto);

    const wasteIssue = await updateWasteIssue({
        ...getDocumentOperation(req, res),
        accesses: req.user?.accesses,
        id: req.params.id,
        wasteIssueDto: sanitizedWasteIssueDto
    });

    return res.status(200).json({
        wasteIssue: presentIssueDocument(wasteIssue, req.user),
        code: successCodeMessages.UPDATED_WASTE_ISSUE
    });
};

export const registerWasteIssueDetails = async (req, res) => {
    await appendWasteIssueDetails({
        ...getDocumentOperation(req, res),
        accesses: req.user?.accesses,
        id: req.params.id,
        details: createWasteIssueItemsDto(req.body.details)
    });
    return res.status(200).json({ code: successCodeMessages.UPDATED_WASTE_ISSUE });
};

export const editWasteIssueHeader = async (req, res) => {

    const wasteIssueDto = createWasteIssueHeaderDtoForEdit(req.body);
    const sanitizedWasteIssueDto = sanitizeEmptyStrings(wasteIssueDto);

    const wasteIssue = await updateWasteIssueHeader({
        ...getDocumentOperation(req, res),
        accesses: req.user?.accesses,
        id: req.params.id,
        wasteIssueDto: sanitizedWasteIssueDto
    });

    return res.status(200).json({
        wasteIssue: presentIssueDocument(wasteIssue, req.user),
        code: successCodeMessages.UPDATED_WASTE_ISSUE
    });
};

export const editWasteIssueDetails = async (req, res) => {

    const wasteIssueDto = createWasteIssueDetailsDtoForEdit(req.body);
    const sanitizedWasteIssueDto = sanitizeEmptyStrings(wasteIssueDto);

    const wasteIssue = await updateWasteIssueDetails({
        ...getDocumentOperation(req, res),
        userId: req.user.id,
        id: req.params.id,
        wasteIssueDto: sanitizedWasteIssueDto
    });

    return res.status(200).json({
        wasteIssue: presentIssueDocument(wasteIssue, req.user),
        code: successCodeMessages.UPDATED_WASTE_ISSUE
    });
};

export const registerWasteIssueDetailReturn = async (req, res) => {

    const returnDto = sanitizeEmptyStrings(createWasteIssueDtoForReturn(req.body));
    const wasteIssueReturn = await returnWasteIssueDetail({
        ...getDocumentOperation(req, res),
        id: req.params.id,
        detailId: req.params.detailId,
        returnDto,
        userId: req.user.id
    });

    return res.status(200).json({
        wasteIssueReturn: presentIssueReturn(wasteIssueReturn, req.user),
        code: successCodeMessages.UPDATED_WASTE_ISSUE
    });
};
