import express from 'express';
import { authorizeUserApi, verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import {
    editMaterial,
    editMaterialStock,
    getAllMaterials,
    registerMaterial,
    removeMaterial
} from '../../../controllers/api/warehouse/materialController.js';
import {
    materialEditValidation,
    materialStockValidation,
    materialValidation
} from '../../../validators/forms/materialValidations.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';

import { registerMaterialBarcode } from '../../../controllers/api/warehouse/supplierArticleBarcodeController.js';

const router = express.Router();

router.post(
    '/barcodes',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.GOODS_RECEIPTS_MANAGE),
    authorizeUserApi(PERMISSIONS.MATERIAL_CATALOGS_MANAGE),
    registerMaterialBarcode
);

router.get(
    '/',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.MATERIALS_READ),
    getAllMaterials
);

router.post(
    '/',
    verifyApiTokenRequired,
    materialValidation,
    validate,
    authorizeUserApi(PERMISSIONS.MATERIALS_WRITE),
    registerMaterial
);

router.patch(
    '/:id',
    verifyApiTokenRequired,
    materialEditValidation,
    validate,
    authorizeUserApi(PERMISSIONS.MATERIALS_WRITE),
    editMaterial
);

router.patch(
    '/:id/stock',
    verifyApiTokenRequired,
    materialStockValidation,
    validate,
    authorizeUserApi(PERMISSIONS.INVENTORY_ADJUST_STOCK_MANUAL),
    editMaterialStock
);

router.delete(
    '/:id',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.MATERIALS_WRITE),
    removeMaterial
);

export default router;
