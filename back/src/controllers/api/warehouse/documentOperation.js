import { AppError } from '../../../errors/AppError.js';
import { persistWriteAudit } from '../../../services/audit/auditService.js';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const getDocumentOperation = (req, res, statusCode = 200) => {
    const key = req.get?.('Idempotency-Key');
    if (key === undefined) return {};

    if (!UUID_V4.test(key)) {
        throw new AppError('La clave de idempotencia debe ser un UUID v4.', 'INVALID_IDEMPOTENCY_KEY', 400);
    }

    // El primer guardado registra la auditoría dentro de la transacción; la recuperación usa ese recibo.
    res.locals.writeAuditCommitted = true;
    return {
        operation: {
            operationId: key.toLowerCase(),
            userId: req.user.id,
            audit: db => persistWriteAudit({ req, statusCode, db })
        }
    };
};
