import express from 'express';
import { authorizeUserApi, verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import { confirmClientMerge, editClient, getAllClients, getClientMergePreview, getDuplicateClients, registerClient } from '../../../controllers/api/sales/clientController.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { clientEditValidation, clientValidation } from '../../../validators/forms/clientValidations.js';
import { validate } from '../../../middleware/validatorMiddleware.js';

const router = express.Router();
const mergeAccess = [verifyApiTokenRequired, authorizeUserApi(PERMISSIONS.CLIENTS_MERGE)];

router.get(
    '/',
    verifyApiTokenRequired,
    authorizeUserApi(PERMISSIONS.CLIENTS_READ),
    getAllClients
);

router.get('/duplicates', ...mergeAccess, getDuplicateClients);
router.get('/:id/merge-preview', ...mergeAccess, getClientMergePreview);
router.post('/:id/merge', ...mergeAccess, confirmClientMerge);

router.post(
    '/',
    verifyApiTokenRequired,
    clientValidation,
    validate,
    authorizeUserApi(PERMISSIONS.CLIENTS_CREATE),
    registerClient
);

router.put(
    '/:id',
    verifyApiTokenRequired,
    clientEditValidation,
    validate,
    authorizeUserApi(PERMISSIONS.CLIENTS_UPDATE),
    editClient
);

export default router;
