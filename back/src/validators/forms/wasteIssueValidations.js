import { issueHeaderValidation, issueImmediateSupplyValidation } from './issueValidations.js';
import { validateIssueDetailsArray, validateIssueProjectQuantityDetailsEdition } from '../fields/fieldsValidator.js';

const validateWasteIssueDetails = (allowProjectQuantity = false) => validateIssueDetailsArray({
    itemIdField: 'wasteId',
    minimumQuantity: 0,
    allowProjectQuantity
});

export const wasteIssueValidation = [
    issueImmediateSupplyValidation,
    ...issueHeaderValidation,
    validateWasteIssueDetails(true)
];

export const wasteIssueUpdateValidation = [
    ...issueHeaderValidation,
    validateWasteIssueDetails()
];

export const wasteIssueHeaderValidation = [
    ...issueHeaderValidation
];

export const wasteIssueDetailsValidation = [
    validateIssueProjectQuantityDetailsEdition
];
