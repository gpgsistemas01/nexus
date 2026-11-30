import express from 'express';
import {
    editWasteIssue,
    editWasteIssueHeader,
    editWasteIssueDetails,
    getAllWasteIssues,
    getWasteIssue,
    registerWasteIssue,
    registerWasteIssueDetails,
    registerWasteIssueDetailReturn
} from '../../../controllers/api/warehouse/wasteIssueController.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { authorizeUserApi, verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import {
    wasteIssueDetailsValidation,
    wasteIssueHeaderValidation,
    wasteIssueUpdateValidation,
    wasteIssueValidation
} from '../../../validators/forms/wasteIssueValidations.js';
import { issueReturnValidation } from '../../../validators/forms/issueReturnValidations.js';
import { validateIssueDetailsArray } from '../../../validators/fields/fieldsValidator.js';

const router = express.Router();

router.get(
    '/',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    getAllWasteIssues
);

router.get(
    '/:id',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    getWasteIssue
);

router.post(
    '/',
    verifyApiTokenRequired,
    wasteIssueValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    registerWasteIssue
);

router.patch(
    '/:id',
    verifyApiTokenRequired,
    wasteIssueUpdateValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    editWasteIssue
);

router.patch(
    '/:id/header',
    verifyApiTokenRequired,
    wasteIssueHeaderValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    editWasteIssueHeader
);

router.patch(
    '/:id/details',
    verifyApiTokenRequired,
    wasteIssueDetailsValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_SUPPLY),
    editWasteIssueDetails
);

router.post(
    '/:id/details',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_MANAGE),
    validateIssueDetailsArray({ itemIdField: 'wasteId' }),
    validate,
    registerWasteIssueDetails
);

router.patch(
    '/:id/details/:detailId/returns',
    verifyApiTokenRequired,
    issueReturnValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTE_ISSUES_SUPPLY),
    registerWasteIssueDetailReturn
);

export default router;
