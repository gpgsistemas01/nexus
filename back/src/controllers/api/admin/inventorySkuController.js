import { AppError } from '../../../errors/AppError.js';
import { persistWriteAudit } from '../../../services/audit/auditService.js';
import { updateInventorySku } from '../../../services/warehouse/materials/inventorySkuService.js';
import { UUID_V4_PATTERN } from '../../../shared/constants/inputValidation.js';

export const editInventorySku = async (req, res) => {
    const { id } = req.params;
    const { scope, expectedSku, suffix } = req.body ?? {};
    const normalized = typeof suffix === 'string' ? suffix.trim().toUpperCase() : null;
    if (!['articles', 'offers'].includes(scope) || !UUID_V4_PATTERN.test(id)
        || typeof expectedSku !== 'string' || !expectedSku || expectedSku.length > 32
        || normalized === null || normalized.length > 25
        || (normalized && (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(normalized) || !/[A-Z]/.test(normalized)))) {
        throw new AppError('Usa de 1 a 25 letras, números y guiones con al menos una letra, o deja el campo vacío.', 'VALIDATION_ERROR', 400);
    }

    const result = await updateInventorySku({
        scope, id, expectedSku, suffix: normalized,
        audit: (db, changes) => persistWriteAudit({ req, statusCode: 200, db, changes })
    });
    res.locals.writeAuditCommitted = true;
    return res.json(result);
};
