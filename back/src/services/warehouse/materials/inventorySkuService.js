import { AppError } from '../../../errors/AppError.js';
import { barcodeTextMatch } from './materialBarcodeFilters.js';
import { getDb } from '../../../repository/baseRepository.js';

export const inventorySkuSelect = {
    internalSku: true,
    skuOverrides: { where: { isCurrent: true }, take: 1, select: { code: true, isCurrent: true } }
};

export const inventorySkuLookupSelect = (barcode, prefix) => barcode ? {
    internalSku: true,
    skuOverrides: {
        where: { OR: [{ isCurrent: true }, { code: barcodeTextMatch(barcode, prefix) }] },
        orderBy: [{ isCurrent: 'desc' }, { code: 'asc' }],
        take: 2,
        select: { code: true, isCurrent: true }
    }
} : inventorySkuSelect;

export const currentInventorySku = row => row.skuOverrides[0]?.code ?? row.internalSku;
const conflict = message => new AppError(message, 'INVENTORY_SKU_CONFLICT', 409);

export const updateInventorySku = ({ scope, id, expectedSku, suffix, audit }) =>
    getDb().$transaction(async tx => {
        const article = scope === 'articles';
        const owner = article ? { materialId: id } : { supplierMaterialId: id };
        if (article) {
            await tx.$queryRaw`SELECT id FROM "Material" WHERE id = ${id}::uuid FOR UPDATE`;
        } else {
            await tx.$queryRaw`SELECT id FROM "SupplierMaterial" WHERE id = ${id}::uuid FOR UPDATE`;
        }
        const row = article
            ? await tx.material.findUnique({ where: { id }, select: inventorySkuSelect })
            : await tx.supplierMaterial.findUnique({ where: { id }, select: inventorySkuSelect });
        if (!row) throw new AppError('El artículo o la oferta ya no existe.', 'VALIDATION_ERROR', 400);
        const previous = currentInventorySku(row);
        if (expectedSku !== previous) throw conflict('El SKU cambió. Actualiza el libro antes de editar.');
        const sku = suffix ? `NX-${article ? 'ART' : 'INV'}-${suffix}` : row.internalSku;
        if (sku === previous) return { sku };

        await tx.inventorySkuOverride.updateMany({ where: { ...owner, isCurrent: true }, data: { isCurrent: false } });
        if (suffix) {
            const updated = await tx.inventorySkuOverride.updateMany({
                where: { code: sku, ...owner }, data: { isCurrent: true }
            });
            if (!updated.count) {
                const created = await tx.inventorySkuOverride.createMany({
                    data: { code: sku, ...owner }, skipDuplicates: true
                });
                if (!created.count) throw conflict('Ese SKU ya identifica otro artículo u oferta.');
            }
        }
        await audit(tx, { scope, id, previous, sku });
        return { sku };
    });
