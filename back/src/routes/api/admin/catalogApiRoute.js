import express from 'express';
import {
    editCatalogEntry,
    getAllCatalogEntries,
    getMaterialBarcodeDirectory,
    registerCatalogEntry,
    removeMaterialCatalogEntry
} from '../../../controllers/api/admin/catalogController.js';
import { confirmMaterialMerge, getMaterialMergePreview, getMaterialMergeSuggestions } from '../../../controllers/api/admin/materialMergeController.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { authorizeUserApi, verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import { catalogEntryEditValidation, catalogEntryValidation } from '../../../validators/forms/catalogValidations.js';

import { editInventorySku } from '../../../controllers/api/admin/inventorySkuController.js';

const router = express.Router();

router.use(verifyApiTokenRequired);
router.use('/:catalog', (req, res, next) => authorizeUserApi(
    req.user.permissions.includes(PERMISSIONS.CATALOGS_MANAGE) ? PERMISSIONS.CATALOGS_MANAGE
        : req.params.catalog === 'materials' || (req.method === 'GET' && ['presentations', 'unit-measures'].includes(req.params.catalog))
            ? PERMISSIONS.MATERIAL_CATALOGS_MANAGE : PERMISSIONS.CATALOGS_MANAGE
)(req, res, next));

router.get(
    '/:catalog',
    getAllCatalogEntries
);

router.post(
    '/:catalog',
    catalogEntryValidation,
    validate,
    registerCatalogEntry
);

router.put(
    '/:catalog/:id',
    catalogEntryEditValidation,
    validate,
    editCatalogEntry
);

router.delete('/materials/:id', removeMaterialCatalogEntry);

router.get('/materials/barcode-directory', authorizeUserApi(PERMISSIONS.MATERIAL_CATALOGS_MANAGE), getMaterialBarcodeDirectory);
router.patch('/materials/barcode-directory/:id', authorizeUserApi(PERMISSIONS.MATERIAL_CATALOGS_MANAGE), editInventorySku);

router.get(
    '/materials/:id/merge-suggestions',
    authorizeUserApi(PERMISSIONS.MATERIALS_MERGE),
    getMaterialMergeSuggestions
);

router.get(
    '/materials/:id/merge-preview',
    authorizeUserApi(PERMISSIONS.MATERIALS_MERGE),
    getMaterialMergePreview
);

router.post(
    '/materials/:id/merge',
    authorizeUserApi(PERMISSIONS.MATERIALS_MERGE),
    confirmMaterialMerge
);

export default router;
