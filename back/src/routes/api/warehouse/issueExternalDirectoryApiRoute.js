import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { FORM_FIELD_LIMITS } from '../../../shared/constants/inputValidation.js';
import { verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import { validateBoolean, validateUUID } from '../../../validators/fields/fieldsValidator.js';
import { validateRecordVersion } from '../../../validators/fields/versionValidator.js';
import { listExternalIssueEntries, registerExternalIssueEntry, updateExternalIssueProvider } from '../../../controllers/api/warehouse/issueExternalDirectoryController.js';

const router = Router();
const validateName = max => body('name').isString().bail().trim()
    .isLength({ min: 1, max }).withMessage('Capture un nombre válido.');
router.use(verifyApiTokenRequired);
router.get('/', query('departmentId').optional().isUUID(4).withMessage('Seleccione un área válida.'), validate, listExternalIssueEntries);
router.post('/', validateName(FORM_FIELD_LIMITS.EXTERNAL_ISSUE_PROVIDER_NAME), validateUUID('departmentId'), validate, registerExternalIssueEntry);
router.put('/:providerId',
    param('providerId').isUUID(4).withMessage('Seleccione un proveedor externo válido.'),
    validateName(FORM_FIELD_LIMITS.EXTERNAL_ISSUE_PROVIDER_NAME), validateUUID('departmentId'),
    validateBoolean('isActive'), validateRecordVersion(), validate, updateExternalIssueProvider
);
router.get('/:providerId/contacts', listExternalIssueEntries);
router.post('/:providerId/contacts', validateName(255), validate, registerExternalIssueEntry);
export default router;
