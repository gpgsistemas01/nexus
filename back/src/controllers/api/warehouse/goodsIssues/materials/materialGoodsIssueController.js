import {
    createMaterialGoodsIssue,
    findAllMaterialGoodsIssues,
    updateMaterialGoodsIssue,
    updateMaterialGoodsIssueDetails,
    updateMaterialGoodsIssueHeader,
    appendMaterialGoodsIssueDetails,
    returnMaterialGoodsIssueDetail
} from '../../../../../services/warehouse/goodsIssues/materials/materialGoodsIssueService.js';
import { buildReadHandler, buildListHandler, buildRegisterHandler, buildEditHandler, buildHeaderHandler, buildAppendHandler, buildDetailsHandler, buildReturnHandler } from '../shared/goodsIssueHandlers.js';

export const getMaterialGoodsIssue = buildReadHandler(findAllMaterialGoodsIssues);
export const getAllMaterialGoodsIssues = buildListHandler(findAllMaterialGoodsIssues);
export const registerMaterialGoodsIssue = buildRegisterHandler(createMaterialGoodsIssue, 'material');
export const editMaterialGoodsIssue = buildEditHandler(updateMaterialGoodsIssue);
export const editMaterialGoodsIssueHeader = buildHeaderHandler(updateMaterialGoodsIssueHeader);
export const registerMaterialGoodsIssueDetails = buildAppendHandler(appendMaterialGoodsIssueDetails);
export const editMaterialGoodsIssueDetails = buildDetailsHandler({
    updateGoodsIssueDetails: updateMaterialGoodsIssueDetails,
    inventoryContext: 'material'
});
export const registerMaterialGoodsIssueDetailReturn = buildReturnHandler({
    returnGoodsIssueDetail: returnMaterialGoodsIssueDetail,
    inventoryContext: 'material'
});
