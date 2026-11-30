import {
    validateGoodsIssueDetailsArray,
    validateIssueProjectQuantityDetailsEdition
} from "../fields/fieldsValidator.js";
import { issueDocumentChangesValidation, issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';

export const goodsIssueValidation = [
    issueImmediateSupplyValidation,
    ...issueHeaderValidation,
    validateGoodsIssueDetailsArray({ allowProjectQuantity: true })
];

export const goodsIssueUpdateValidation = [
    ...issueHeaderValidation,
    ...issueDocumentChangesValidation,
    validateGoodsIssueDetailsArray({ allowDetailId: true, allowDocumentChanges: true })
];

export const goodsIssueDetailsValidation = [
    validateIssueProjectQuantityDetailsEdition
];
