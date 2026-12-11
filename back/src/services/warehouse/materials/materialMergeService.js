import { createHash } from 'node:crypto';
import { AppError } from '../../../errors/AppError.js';
import { isDatabaseContentionError } from '../../../errors/databaseError.js';
import { FORM_FIELD_LIMITS, UUID_V4_PATTERN } from '../../../shared/constants/inputValidation.js';
import { getDb } from '../../../repository/baseRepository.js';

const MATERIAL_SELECT = {
    id: true,
    version: true,
    name: true,
    sku: true,
    type: true,
    presentationId: true,
    unitMeasureId: true,
    base: true,
    height: true,
    presentation: { select: { name: true } },
    unitMeasure: { select: { name: true, symbol: true } }
};
const OFFER_SELECT = {
    id: true,
    supplierId: true,
    supplier: { select: { tradeName: true } },
    sku: true,
    currentStock: true,
    convertedQuantity: true,
    minStock: true,
    maxUnitCost: true,
    isActive: true,
    referenceConeWeightKg: true,
    referenceRollTotalWeightKg: true
};
const invalid = message => new AppError(message, 'VALIDATION_ERROR', 400);
const conflict = message => new AppError(message, 'MATERIAL_MERGE_CONFLICT', 409);

const validatePair = (sourceId, targetId) => {
    if (typeof sourceId !== 'string' || typeof targetId !== 'string'
        || !UUID_V4_PATTERN.test(sourceId) || !UUID_V4_PATTERN.test(targetId)
        || sourceId.toLowerCase() === targetId.toLowerCase()) {
        throw invalid('Selecciona dos artículos distintos.');
    }

    return [sourceId.toLowerCase(), targetId.toLowerCase()];
};

const sameValue = (left, right) => String(left ?? '') === String(right ?? '');
const compatibleMaterials = (source, target) =>
    source.type === target.type
    && source.presentationId === target.presentationId
    && source.unitMeasureId === target.unitMeasureId
    && sameValue(source.base, target.base)
    && sameValue(source.height, target.height);

const getReferenceCounts = async (db, id) => {
    const [
        goodsReceiptDetails,
        goodsIssueDetails,
        movementDetails,
        stockAdjustmentDetails,
        goodsReceiptDetailChanges,
        goodsIssueReturns,
        wasteRolls
    ] = await Promise.all([
        db.goodsReceiptDetail.count({ where: { materialId: id } }),
        db.goodsIssueDetail.count({ where: { materialId: id } }),
        db.movementDetail.count({ where: { materialId: id } }),
        db.stockAdjustmentDetail.count({ where: { materialId: id } }),
        db.goodsReceiptDetailChange.count({
            where: { OR: [{ previousMaterialId: id }, { correctedMaterialId: id }] }
        }),
        db.goodsIssueReturn.count({ where: { materialId: id } }),
        db.waste.count({ where: { sourceMaterialId: id } })
    ]);

    return {
        goodsReceiptDetails,
        goodsIssueDetails,
        movementDetails,
        stockAdjustmentDetails,
        goodsReceiptDetailChanges,
        goodsIssueReturns,
        wasteRolls
    };
};

const makeOfferPlan = (sourceOffers, targetOffers) => {
    const targetBySupplier = new Map(targetOffers.map(offer => [offer.supplierId, offer]));
    const offers = sourceOffers.map(source => {
        const target = targetBySupplier.get(source.supplierId);
        return {
            source,
            target,
            supplierName: source.supplier.tradeName,
            resultingStock: target
                ? source.currentStock.plus(target.currentStock).toString()
                : source.currentStock.toString()
        };
    });

    return {
        offers,
        summary: {
            moved: offers.filter(offer => !offer.target).length,
            combined: offers.filter(offer => offer.target).length
        }
    };
};

const prepareMaterialMerge = async (db, sourceId, targetId) => {
    const materials = await db.material.findMany({
        where: { id: { in: [sourceId, targetId] } },
        select: MATERIAL_SELECT
    });
    const source = materials.find(material => material.id === sourceId);
    const target = materials.find(material => material.id === targetId);
    if (!source || !target) throw conflict('Uno de los artículos ya no existe.');
    if (!compatibleMaterials(source, target)) {
        throw conflict('Sólo se pueden unificar artículos del mismo tipo, presentación, unidad y medidas.');
    }

    const [sourceOffers, targetOffers, references] = await Promise.all([
        db.supplierMaterial.findMany({
            where: { materialId: sourceId },
            select: OFFER_SELECT,
            orderBy: { supplierId: 'asc' }
        }),
        db.supplierMaterial.findMany({
            where: { materialId: targetId },
            select: OFFER_SELECT,
            orderBy: { supplierId: 'asc' }
        }),
        getReferenceCounts(db, sourceId)
    ]);
    const offerPlan = makeOfferPlan(sourceOffers, targetOffers);
    const revision = createHash('sha256')
        .update(JSON.stringify([source, target, sourceOffers, targetOffers, references]))
        .digest('hex');

    return { source, target, sourceOffers, targetOffers, references, offerPlan, revision };
};

const referenceTotal = references => Object.values(references).reduce((total, count) => total + count, 0);

const toPreview = plan => ({
    source: plan.source,
    target: plan.target,
    revision: plan.revision,
    skuToRetain: plan.target.sku ?? plan.source.sku ?? null,
    offers: {
        ...plan.offerPlan.summary,
        combinations: plan.offerPlan.offers
            .filter(offer => offer.target)
            .map(({ supplierName, source, target, resultingStock }) => ({
                supplierName,
                sourceStock: source.currentStock.toString(),
                targetStock: target.currentStock.toString(),
                resultingStock
            }))
    },
    references: plan.references,
    affectedReferences: referenceTotal(plan.references)
});

const assertCount = (actual, expected) => {
    if (actual !== expected) throw conflict('Los registros cambiaron. Genera otra vista previa.');
};

const mergeOffers = async (tx, plan) => {
    for (const offer of plan.offerPlan.offers) {
        if (!offer.target) {
            const moved = await tx.supplierMaterial.updateMany({
                where: { id: offer.source.id, materialId: plan.source.id },
                data: { materialId: plan.target.id }
            });
            assertCount(moved.count, 1);
            continue;
        }

        const updated = await tx.$executeRaw`
            UPDATE "SupplierMaterial" AS target
            SET
                "currentStock" = target."currentStock" + source."currentStock",
                "convertedQuantity" = target."convertedQuantity" + source."convertedQuantity",
                "maxUnitCost" = GREATEST(target."maxUnitCost", source."maxUnitCost"),
                "minStock" = GREATEST(target."minStock", source."minStock"),
                "isActive" = target."isActive" OR source."isActive",
                "sku" = COALESCE(target."sku", source."sku"),
                "referenceConeWeightKg" = COALESCE(target."referenceConeWeightKg", source."referenceConeWeightKg"),
                "referenceRollTotalWeightKg" = COALESCE(target."referenceRollTotalWeightKg", source."referenceRollTotalWeightKg")
            FROM "SupplierMaterial" AS source
            WHERE source."id" = ${offer.source.id}::uuid
              AND target."id" = ${offer.target.id}::uuid
        `;
        assertCount(updated, 1);
        const deleted = await tx.supplierMaterial.deleteMany({
            where: { id: offer.source.id, materialId: plan.source.id }
        });
        assertCount(deleted.count, 1);
    }
};

const moveReferences = async (tx, sourceId, targetId, references) => {
    const moves = [
        ['goodsReceiptDetails', () => tx.goodsReceiptDetail.updateMany({
            where: { materialId: sourceId }, data: { materialId: targetId }
        })],
        ['goodsIssueDetails', () => tx.goodsIssueDetail.updateMany({
            where: { materialId: sourceId }, data: { materialId: targetId }
        })],
        ['movementDetails', () => tx.movementDetail.updateMany({
            where: { materialId: sourceId }, data: { materialId: targetId }
        })],
        ['stockAdjustmentDetails', () => tx.stockAdjustmentDetail.updateMany({
            where: { materialId: sourceId }, data: { materialId: targetId }
        })],
        ['goodsIssueReturns', () => tx.goodsIssueReturn.updateMany({
            where: { materialId: sourceId }, data: { materialId: targetId }
        })],
        ['wasteRolls', () => tx.waste.updateMany({
            where: { sourceMaterialId: sourceId }, data: { sourceMaterialId: targetId }
        })]
    ];
    const counts = {};
    for (const [key, move] of moves) {
        const result = await move();
        counts[key] = result.count;
        assertCount(result.count, references[key]);
    }

    const receiptChanges = await tx.$executeRaw`
        UPDATE "GoodsReceiptDetailChange"
        SET
            "previousMaterialId" = CASE WHEN "previousMaterialId" = ${sourceId}::uuid
                THEN ${targetId}::uuid ELSE "previousMaterialId" END,
            "correctedMaterialId" = CASE WHEN "correctedMaterialId" = ${sourceId}::uuid
                THEN ${targetId}::uuid ELSE "correctedMaterialId" END
        WHERE "previousMaterialId" = ${sourceId}::uuid
           OR "correctedMaterialId" = ${sourceId}::uuid
    `;
    counts.goodsReceiptDetailChanges = receiptChanges;
    assertCount(receiptChanges, references.goodsReceiptDetailChanges);

    return counts;
};

export const previewMaterialMerge = async ({ sourceId, targetId }) => {
    const [source, target] = validatePair(sourceId, targetId);
    return toPreview(await prepareMaterialMerge(getDb(), source, target));
};

export const mergeMaterials = async ({
    sourceId,
    targetId,
    expectedRevision,
    reason,
    audit
}) => {
    const [source, target] = validatePair(sourceId, targetId);
    const explanation = typeof reason === 'string' ? reason.trim() : '';
    if (!explanation || Array.from(explanation).length > FORM_FIELD_LIMITS.OBSERVATIONS
        || typeof expectedRevision !== 'string' || !/^[a-f0-9]{64}$/.test(expectedRevision)) {
        throw invalid('Indica un motivo válido y revisa los artículos antes de confirmar.');
    }

    try {
        return await getDb().$transaction(async tx => {
            await tx.$queryRaw`
                SELECT "id" FROM "Material"
                WHERE "id" IN (${source}::uuid, ${target}::uuid)
                ORDER BY "id" FOR UPDATE
            `;
            await tx.$queryRaw`
                SELECT "id" FROM "SupplierMaterial"
                WHERE "materialId" IN (${source}::uuid, ${target}::uuid)
                ORDER BY "supplierId", "materialId" FOR UPDATE
            `;

            const plan = await prepareMaterialMerge(tx, source, target);
            if (plan.revision !== expectedRevision) {
                throw conflict('Los datos cambiaron. Genera otra vista previa.');
            }

            await mergeOffers(tx, plan);
            const movedReferences = await moveReferences(tx, source, target, plan.references);
            await tx.material.delete({ where: { id: source } });
            if (!plan.target.sku && plan.source.sku) {
                await tx.material.update({
                    where: { id: plan.target.id },
                    data: { sku: plan.source.sku }
                });
            }

            await audit(tx, {
                reason: explanation,
                source: { id: plan.source.id, name: plan.source.name, sku: plan.source.sku },
                target: { id: plan.target.id, name: plan.target.name, sku: plan.target.sku },
                offers: plan.offerPlan.summary,
                references: movedReferences
            });

            return {
                movedOffers: plan.sourceOffers.length,
                movedReferences: referenceTotal(movedReferences),
                combinedOffers: plan.offerPlan.summary.combined
            };
        }, { timeout: 30000 });
    } catch (error) {
        if (isDatabaseContentionError(error) || error?.code === 'P2034') {
            throw conflict('Los datos están en uso. Genera otra vista previa.');
        }
        throw error;
    }
};
