import { AppError } from '../../../errors/AppError.js';
import { getDb } from '../../../repository/baseRepository.js';
import { lockMaterialIdentity } from '../../../repository/warehouse/stockLockRepository.js';

const conflict = () => new AppError(
    'El código ya está vinculado a otro artículo para este proveedor.',
    'SUPPLIER_BARCODE_CONFLICT',
    409
);

export const registerSupplierArticleBarcode = ({ supplierId, materialId, code, type, audit }) =>
    getDb().$transaction(async tx => {
        await lockMaterialIdentity({ tx, id: materialId });
        const [supplier] = await tx.$queryRaw`
            SELECT "id" FROM "Supplier" WHERE "id" = ${supplierId}::uuid AND "isActive" FOR SHARE
        `;
        const article = await tx.material.findFirst({ where: { id: materialId, type }, select: { id: true } });
        const offer = await tx.supplierMaterial.findUnique({
            where: { supplierId_materialId: { supplierId, materialId } },
            select: { isActive: true }
        });
        if (!supplier || !article || offer?.isActive === false) {
            throw new AppError('El artículo o proveedor no está disponible para esta compra.', 'VALIDATION_ERROR', 400);
        }

        const [legacyArticle, legacyOffer] = await Promise.all([
            tx.material.findFirst({ where: { sku: code, id: { not: materialId } }, select: { id: true } }),
            tx.supplierMaterial.findFirst({
                where: { supplierId, sku: code, materialId: { not: materialId } }, select: { id: true }
            })
        ]);
        if (legacyArticle || legacyOffer) throw conflict();

        const data = { supplierId, materialId, code };
        const result = await tx.supplierArticleBarcode.createMany({ data, skipDuplicates: true });
        const barcode = await tx.supplierArticleBarcode.findUniqueOrThrow({
            where: { supplierId_code: { supplierId, code } }
        });
        if (barcode.materialId !== materialId) throw conflict();

        if (result.count) await audit(tx, data);
        return barcode;
    });
