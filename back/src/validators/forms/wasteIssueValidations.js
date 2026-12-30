import { issueDocumentChangesValidation, issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';
import { validateIssueDetailsArray, validateIssueProjectQuantityDetailsEdition } from '../fields/fieldsValidator.js';

const validateWasteIssueDetails = (allowProjectQuantity = false, allowDocumentChanges = false) => validateIssueDetailsArray({
    itemIdField: 'wasteId',
    minimumQuantity: 0,
    allowRollGroups: true,
    allowProjectQuantity,
    allowDocumentChanges
});

export const wasteIssueAppendValidation = validateWasteIssueDetails();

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
