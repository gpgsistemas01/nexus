import { Router } from 'express';
import { body } from 'express-validator';
import { verifyApiTokenRequired } from '../../../middleware/authMiddleware.js';
import { validate } from '../../../middleware/validatorMiddleware.js';
import { listExternalIssueEntries, registerExternalIssueEntry } from '../../../controllers/api/warehouse/issueExternalDirectoryController.js';

const router = Router();
const validateName = max => body('name').isString().bail().trim()
    .isLength({ min: 1, max }).withMessage('Capture un nombre válido.');
router.use(verifyApiTokenRequired);
router.get('/', listExternalIssueEntries);
router.post('/', validateName(120), validate, registerExternalIssueEntry);
router.get('/:providerId/contacts', listExternalIssueEntries);
router.post('/:providerId/contacts', validateName(255), validate, registerExternalIssueEntry);
export default router;
