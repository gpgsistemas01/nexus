import {
    validateGoodsIssueDetailsArray,
    validateIssueProjectQuantityDetailsEdition
} from "../fields/fieldsValidator.js";
import { issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';

export const goodsIssueValidation = [
    issueImmediateSupplyValidation,
    ...issueHeaderValidation,
    validateGoodsIssueDetailsArray({ allowProjectQuantity: true })
];

export const goodsIssueUpdateValidation = [
    ...issueHeaderValidation,
    validateGoodsIssueDetailsArray({ allowDetailId: true })
];

export const goodsIssueDetailsValidation = [
    validateIssueProjectQuantityDetailsEdition
];
