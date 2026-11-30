import {
    createConsumableGoodsIssue,
    findAllConsumableGoodsIssues,
    updateConsumableGoodsIssue,
    updateConsumableGoodsIssueDetails,
    updateConsumableGoodsIssueHeader,
    appendConsumableGoodsIssueDetails,
    returnConsumableGoodsIssueDetail
} from '../../../../../services/warehouse/goodsIssues/consumables/consumableGoodsIssueService.js';
import { buildReadHandler, buildListHandler, buildRegisterHandler, buildEditHandler, buildHeaderHandler, buildAppendHandler, buildDetailsHandler, buildReturnHandler } from '../shared/goodsIssueHandlers.js';

export const getConsumableGoodsIssue = buildReadHandler(findAllConsumableGoodsIssues);
export const getAllConsumableGoodsIssues = buildListHandler(findAllConsumableGoodsIssues);
export const registerConsumableGoodsIssue = buildRegisterHandler(createConsumableGoodsIssue, 'consumable');
export const editConsumableGoodsIssue = buildEditHandler(updateConsumableGoodsIssue);
export const editConsumableGoodsIssueHeader = buildHeaderHandler(updateConsumableGoodsIssueHeader);
export const registerConsumableGoodsIssueDetails = buildAppendHandler(appendConsumableGoodsIssueDetails);
export const editConsumableGoodsIssueDetails = buildDetailsHandler({
    updateGoodsIssueDetails: updateConsumableGoodsIssueDetails,
    inventoryContext: 'consumable'
});
export const registerConsumableGoodsIssueDetailReturn = buildReturnHandler({
    returnGoodsIssueDetail: returnConsumableGoodsIssueDetail,
    inventoryContext: 'consumable'
});
