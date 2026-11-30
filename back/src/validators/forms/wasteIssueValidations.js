import { issueDocumentChangesValidation, issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';
import { validateIssueDetailsArray, validateIssueProjectQuantityDetailsEdition } from '../fields/fieldsValidator.js';

const validateWasteIssueDetails = (allowProjectQuantity = false, allowDocumentChanges = false) => validateIssueDetailsArray({
    itemIdField: 'wasteId',
    minimumQuantity: 0,
    allowProjectQuantity,
    allowDocumentChanges
});

export const wasteIssueValidation = [
    issueImmediateSupplyValidation,
    ...issueHeaderValidation,
    validateWasteIssueDetails(true)
];

export const wasteIssueUpdateValidation = [
    ...issueHeaderValidation,
    ...issueDocumentChangesValidation,
    validateWasteIssueDetails(false, true)
];

export const wasteIssueHeaderValidation = [
    ...issueHeaderValidation
];

export const wasteIssueDetailsValidation = [
    validateIssueProjectQuantityDetailsEdition
];
