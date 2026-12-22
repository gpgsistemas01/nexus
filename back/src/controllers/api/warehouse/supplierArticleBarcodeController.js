import { AppError } from '../../../errors/AppError.js';
import { persistWriteAudit } from '../../../services/audit/auditService.js';
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { UUID_V4_PATTERN } from '../../../shared/constants/inputValidation.js';
import { registerSupplierArticleBarcode } from '../../../services/warehouse/materials/supplierArticleBarcodeService.js';
import { getInventoryBarcode } from '../../../utils/requestQueryUtils.js';

const registerBarcode = type => async (req, res) => {
    const { supplierId, materialId, code } = req.body ?? {};
    const { barcode } = getInventoryBarcode({ barcode: code, catalog: 'true', supplierId });
    if (!barcode || /^NX-(ART|INV)-/i.test(barcode) || typeof materialId !== 'string'
        || !UUID_V4_PATTERN.test(materialId)) {
        throw new AppError('Captura un código externo y selecciona un artículo válido.', 'VALIDATION_ERROR', 400);
    }

    const result = await registerSupplierArticleBarcode({
        supplierId, materialId, code: barcode, type,
        audit: (db, changes) => persistWriteAudit({ req, statusCode: 200, db, changes })
    });
    res.locals.writeAuditCommitted = true;
    return res.json(result);
};

export const registerMaterialBarcode = registerBarcode(MATERIAL_TYPES.MATERIAL);
export const registerConsumableBarcode = registerBarcode(MATERIAL_TYPES.CONSUMABLE);
