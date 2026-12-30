import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';

export const resolveMeasuredWastePiece = async ({ tx, origin, height, unitCost }) => {
    const { name, sourceMaterialId, supplierId, presentationId, unitMeasureId, base } = origin;
    const where = {
        sourceMaterialId, supplierId, presentationId, unitMeasureId, base, height,
        coneWeightKg: null, totalWeightKg: null
    };
    const select = { id: true, name: true, base: true, height: true };
    const existing = await tx.waste.findFirst({ where, select });
    if (existing) return existing;

    await tx.waste.createMany({
        data: [{ ...where, name, maxUnitCost: unitCost }],
        skipDuplicates: true
    });
    const stored = await tx.waste.findFirst({ where, select });
    if (!stored) throw new IssueRollCutConflict('El sobrante coincide con una merma de otro origen.');
    return stored;
};
