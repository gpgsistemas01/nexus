import express from 'express';
import { authorizeUserApi, verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import {
    editWaste,
    editWasteStock,
    getAllWastes,
    getWasteMaterialTemplates,
    registerWaste,
    registerWasteStockAddition
} from '../../../controllers/api/warehouse/wasteController.js';
import {
    wasteEditValidation,
    wasteStockAdditionValidation,
    wasteStockAdjustmentValidation,
    wasteValidation
} from '../../../validators/forms/wasteValidations.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';

const router = express.Router();

router.get(
    '/material-templates',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.WASTES_WRITE),
    getWasteMaterialTemplates
);

router.get(
    '/',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.WASTES_READ),
    getAllWastes
);

router.post(
    '/',
    verifyApiTokenRequired,
    wasteValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTES_WRITE),
    registerWaste
);

router.patch(
    '/:id',
    verifyApiTokenRequired,
    wasteEditValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTES_WRITE),
    editWaste
);

router.post(
    '/:id/stock-additions',
    verifyApiTokenRequired,
    wasteStockAdditionValidation,
    validate,
    authorizeUserApi(PERMISSIONS.WASTES_ADD_STOCK),
    registerWasteStockAddition
);

router.patch(
    '/:id/stock',
    verifyApiTokenRequired,
    wasteStockAdjustmentValidation,
    validate,
    authorizeUserApi(PERMISSIONS.INVENTORY_ADJUST_STOCK_MANUAL),
    editWasteStock
);

export default router;
