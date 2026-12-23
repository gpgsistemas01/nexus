import { authorizeUserApi, verifyApiTokenRequired } from '../../../../../middleware/authMiddleware.js';
import { validate } from '../../../../../middleware/validatorMiddleware.js';
import {
    goodsIssueValidation,
    goodsIssueUpdateValidation,
    goodsIssueDetailsValidation,
    consumableIssueValidation,
    consumableIssueUpdateValidation
} from '../../../../../validators/forms/goodsIssueValidations.js';
import { issueHeaderValidation } from '../../../../../validators/forms/issueValidations.js';
import { issueReturnValidation } from '../../../../../validators/forms/issueReturnValidations.js';
import { PERMISSIONS } from '../../../../../shared/constants/permissions.js';
import { validateGoodsIssueDetailsArray } from '../../../../../validators/fields/fieldsValidator.js';

const manage = authorizeUserApi(PERMISSIONS.GOODS_ISSUES_MANAGE);
const supply = authorizeUserApi(PERMISSIONS.GOODS_ISSUE_DETAILS_MANAGE);

export const createGoodsIssueRouteMiddleware = ({ requireSupplier = true } = {}) => ({
    list: [verifyApiTokenRequired, manage],
    register: [verifyApiTokenRequired, requireSupplier ? goodsIssueValidation : consumableIssueValidation, validate, manage],
    edit: [verifyApiTokenRequired, requireSupplier ? goodsIssueUpdateValidation : consumableIssueUpdateValidation, validate, manage],
    editHeader: [verifyApiTokenRequired, issueHeaderValidation, validate, manage],
    appendDetails: [verifyApiTokenRequired, manage, validateGoodsIssueDetailsArray({ requireSupplier }), validate],
    editDetails: [verifyApiTokenRequired, goodsIssueDetailsValidation, validate, supply],
    returnDetail: [verifyApiTokenRequired, issueReturnValidation, validate, supply]
});
