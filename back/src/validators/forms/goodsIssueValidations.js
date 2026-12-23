import {
    validateGoodsIssueDetailsArray,
    validateIssueProjectQuantityDetailsEdition
} from "../fields/fieldsValidator.js";
import { issueDocumentChangesValidation, issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';

const register = requireSupplier => [
    issueImmediateSupplyValidation,
    ...issueHeaderValidation,
    validateGoodsIssueDetailsArray({ allowProjectQuantity: true, requireSupplier })
];

const edit = requireSupplier => [
    ...issueHeaderValidation,
    ...issueDocumentChangesValidation,
    validateGoodsIssueDetailsArray({ allowDetailId: true, allowDocumentChanges: true, requireSupplier })
];

export const goodsIssueValidation = register(true);
export const goodsIssueUpdateValidation = edit(true);
export const consumableIssueValidation = register(false);
export const consumableIssueUpdateValidation = edit(false);

export const goodsIssueDetailsValidation = [
    validateIssueProjectQuantityDetailsEdition
];
