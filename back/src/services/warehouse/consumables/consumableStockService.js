import { Prisma } from '../../../../generated/prisma/client.ts';
import { GoodsIssueInsufficientStock, GoodsIssueMissingMaxUnitCost } from '../../../errors/inventory/stockError.js';
import { lockMaterialIdentities, lockSupplierMaterialsForIssue } from '../../../repository/warehouse/stockLockRepository.js';

export const activeConsumableOffers = { isActive: true, supplier: { isActive: true } };

export const summarizeConsumableOffers = ({ db, materialIds, includeStock = false, includeCost = true }) => {
    if (!materialIds.length) return [];
    return db.supplierMaterial.groupBy({
        by: ['materialId'],
        where: { ...activeConsumableOffers, materialId: { in: materialIds } },
        ...(includeStock && { _sum: { currentStock: true, convertedQuantity: true, minStock: true } }),
        ...(includeCost && { _max: { maxUnitCost: true } })
    });
};

export const allocateConsumableIssueStock = async ({ tx, movements }) => {
    const materialIds = [...new Set(movements.filter(row => !row.supplierId).map(row => row.materialId))];
    if (!materialIds.length) return movements;

    await lockMaterialIdentities({ tx, materialIds });
    const locked = await lockSupplierMaterialsForIssue({
        tx, materialIds, supplyImmediately: true, pairs: movements.filter(row => row.supplierId)
    });
    const offers = await tx.supplierMaterial.findMany({
        where: { ...activeConsumableOffers, id: { in: locked.map(row => row.id) }, materialId: { in: materialIds } },
        select: { materialId: true, supplierId: true, currentStock: true, maxUnitCost: true }
    });

    const byMaterial = new Map(materialIds.map(id => [id, { offers: [], unitCost: new Prisma.Decimal(0) }]));
    for (const offer of offers) {
        const group = byMaterial.get(offer.materialId);
        group.offers.push(offer);
        if (offer.maxUnitCost?.gt(group.unitCost)) group.unitCost = offer.maxUnitCost;
    }
    // Reserva las partidas históricas con proveedor antes de repartir el saldo libre.
    for (const row of movements) {
        if (!row.supplierId) continue;
        const offer = byMaterial.get(row.materialId)?.offers.find(item => item.supplierId === row.supplierId);
        if (offer) offer.currentStock = offer.currentStock.minus(row.quantity);
    }

    return movements.flatMap(row => {
        if (row.supplierId) return [row];
        const { offers, unitCost } = byMaterial.get(row.materialId);
        const meta = { materialId: row.materialId, materialName: row.materialName, requestedQuantity: row.quantity };
        if (!unitCost.gt(0)) throw new GoodsIssueMissingMaxUnitCost(meta);

        offers.sort((a, b) => b.currentStock.comparedTo(a.currentStock) || a.supplierId.localeCompare(b.supplierId));
        let remaining = new Prisma.Decimal(row.quantity);
        const allocated = [];
        for (const offer of offers) {
            if (remaining.isZero() || !offer.currentStock.gt(0)) break;
            const quantity = Prisma.Decimal.min(offer.currentStock, remaining);
            offer.currentStock = offer.currentStock.minus(quantity);
            remaining = remaining.minus(quantity);
            allocated.push({
                ...row, supplierId: offer.supplierId, quantity: quantity.toNumber(), cost: { unitCost }
            });
        }
        if (!remaining.isZero()) throw new GoodsIssueInsufficientStock(meta);
        return allocated;
    });
};
