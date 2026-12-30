import { INVENTORY_MOVEMENT_TYPES } from '../../../constants/inventory.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { WasteIssueDetailNotFound } from '../../../errors/warehouse/wasteIssueError.js';
import { calculateConvertedQuantity } from '../../../shared/inventory/stockQuantity.js';
import { normalizeDecimal } from '../../../shared/utils/numberUtils.js';
import { groupIssueRollStrips } from '../issues/issueRollStrips.js';
import { resolveMeasuredWastePiece } from '../wastes/measuredWastePieceService.js';
import { applyWasteMovement } from '../wastes/wasteMovementService.js';
import { registerWasteStockEntry } from '../wastes/wasteStockEntryService.js';
import { assertWasteRollCanBeCut } from './wasteIssueHelpers.js';

export const applyWasteIssueRollCuts = async ({ tx, issue, strips, movements, userId }) => {
    const groups = groupIssueRollStrips(strips, strip => strip.wasteId).map(group => {
        const { waste, wasteId, rollGroup, materialName } = group.strips[0];
        assertWasteRollCanBeCut(waste, group.length);
        return {
            ...group, waste, rollGroup,
            remaining: normalizeDecimal(Number(waste.height) - group.length),
            sourceMovement: {
                wasteId, materialName, quantity: 1,
                movementDetailId: group.sourceMovementDetailId,
                convertedQuantity: calculateConvertedQuantity({ quantity: 1, base: waste.base, height: waste.height })
            }
        };
    });
    const movement = await applyWasteMovement({
        tx, reference: { wasteIssueId: issue.id },
        details: [...movements, ...groups.map(group => group.sourceMovement)],
        movementType: INVENTORY_MOVEMENT_TYPES.ISSUE
    });
    const unitCostBySource = new Map(movement.details.map(source => [source.id, source.cost?.unitCost]));

    for (const group of groups) {
        const unitCost = unitCostBySource.get(group.sourceMovementDetailId);
        let remainderEntryId;
        if (group.remaining > 0) {
            const waste = await resolveMeasuredWastePiece({
                tx, origin: group.waste, height: group.remaining, unitCost
            });
            const entry = await registerWasteStockEntry({
                tx, waste, userId, quantity: 1, cost: { unitCost },
                observations: `Sobrante de corte en ${issue.referenceNumber}, rollo ${group.rollGroup}.`
            });
            remainderEntryId = entry.id;
        }
        const cut = await tx.wasteIssueRollCut.create({
            data: { sourceMovementDetailId: group.sourceMovementDetailId, remainderEntryId },
            select: { id: true }
        });
        const updated = await tx.wasteIssueDetail.updateMany({
            where: { wasteIssueId: issue.id, id: { in: group.strips.map(strip => strip.id) }, rollCutId: null },
            data: { rollGroup: group.rollGroup, rollCutId: cut.id }
        });
        if (updated.count !== group.strips.length) throw new WasteIssueDetailNotFound();
    }
};

export const buildWasteStripReturnMovement = async ({ tx, detail, sourceMovementDetailId }) => {
    const source = detail.rollCut?.sourceMovementDetail;
    if (!source?.cost || (sourceMovementDetailId && sourceMovementDetailId.toLowerCase() !== source.id)) {
        throw new IssueRollCutConflict('La tira debe devolverse contra su corte de origen.');
    }
    const { unitCost } = source.cost;
    const waste = await resolveMeasuredWastePiece({ tx, origin: detail.waste, height: detail.quantity, unitCost });
    return {
        wasteId: waste.id,
        wasteIssueDetailId: detail.id,
        quantity: 1,
        convertedQuantity: Number(detail.convertedQuantity),
        cost: { unitCost },
        returnAllocations: [{ sourceMovementDetailId: source.id, quantity: detail.quantity }]
    };
};
