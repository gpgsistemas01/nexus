import { randomUUID } from 'node:crypto';
import { DOCUMENT_REFERENCE_TYPES } from '../../../constants/documentReferenceTypes.js';
import { INVENTORY_MOVEMENT_TYPES } from '../../../constants/inventory.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { GoodsIssueDetailNotFound } from '../../../errors/warehouse/goodsIssueError.js';
import { MaterialInactiveConflict } from '../../../errors/warehouse/materialError.js';
import { SupplierInactiveConflict } from '../../../errors/warehouse/supplierError.js';
import { lockSupplierMaterialsForIssue } from '../../../repository/warehouse/stockLockRepository.js';
import { createGoodsIssueRollCut } from '../../../repository/warehouse/issueDetailRepository.js';
import { normalizeDecimal } from '../../../shared/utils/numberUtils.js';
import { buildStockKey, parseStockKey } from '../../../utils/formattersUtils.js';
import { generateYearlyReferenceNumber } from '../../document/referenceNumberService.js';
import { applyInventoryMovement } from '../../inventory/movementService.js';
import { findMaterialByIdentity } from '../materials/materialHelpers.js';
import { ensureSupplierMaterials } from '../materials/supplierMaterialService.js';
import { findSupplierMaterialsForStockMovement } from '../materials/supplierMaterialStockService.js';
import { assertMaterialDetailMatchesInventory } from '../materials/materialDocumentSnapshot.js';
import { registerWasteStockEntry } from '../wastes/wasteStockEntryService.js';

const keyFor = item => buildStockKey(item.materialId, item.supplierId);
const stockPair = ({ materialId, supplierId }) => ({ materialId, supplierId });
const uniquePairs = items => [...new Set(items.map(keyFor))].map(parseStockKey);

const loadOffers = ({ tx, pairs }) => findSupplierMaterialsForStockMovement({
    tx, where: { OR: pairs }, includeSpecification: true, includeAvailability: true
});

const resolveStockPieceMaterialId = async ({ tx, material, height }) => {
    const { name, type, base, presentation, unitMeasure } = material;
    const rest = { name, type, base, height };
    const relations = { presentationId: presentation.id, unitMeasureId: unitMeasure.id };
    const existing = await findMaterialByIdentity({ tx, rest, relations });
    if (existing) return existing.id;

    // El índice de identidad resuelve altas simultáneas con Catálogo y Compras.
    await tx.material.createMany({ data: [{ ...rest, ...relations }], skipDuplicates: true });
    const stored = await findMaterialByIdentity({ tx, rest, relations });
    if (!stored) throw new IssueRollCutConflict();
    return stored.id;
};

const groupStrips = strips => {
    const groups = new Map();
    for (const strip of strips) {
        const key = `${keyFor(strip)}:${strip.rollGroup}`;
        if (!groups.has(key)) {
            groups.set(key, { ...stockPair(strip), rollGroup: strip.rollGroup, sourceMovementDetailId: randomUUID(), strips: [], length: 0 });
        }
        const group = groups.get(key);
        group.strips.push(strip);
        group.length = normalizeDecimal(group.length + Number(strip.quantity));
    }
    return [...groups.values()];
};

const ensureOffers = async ({ tx, pieces }) => {
    const bySupplier = new Map();
    for (const { supplierId, materialId } of pieces) {
        if (!bySupplier.has(supplierId)) bySupplier.set(supplierId, []);
        bySupplier.get(supplierId).push(materialId);
    }
    for (const supplierId of [...bySupplier.keys()].sort()) {
        await ensureSupplierMaterials({ tx, supplierId, materialIds: bySupplier.get(supplierId) });
    }
};

const applyPieceEntries = ({ tx, goodsIssueId, pieces, offers }) => {
    const costByOffer = new Map();
    for (const piece of pieces) {
        const key = keyFor(piece);
        costByOffer.set(key, Math.max(costByOffer.get(key) ?? 0, Number(piece.cost.unitCost)));
    }
    return applyInventoryMovement({
        tx,
        reference: { goodsIssueId },
        details: pieces,
        movementType: INVENTORY_MOVEMENT_TYPES.ENTRY,
        supplierMaterials: offers.map(offer => ({ ...offer, receiptUnitCost: costByOffer.get(keyFor(offer)) }))
    });
};

const registerWasteRemainder = async ({ tx, issue, group, userId }) => {
    const { material, materialId, supplierId, remaining, unitCost } = group;
    const referenceNumber = await generateYearlyReferenceNumber({
        type: DOCUMENT_REFERENCE_TYPES.WASTE_STOCK_ENTRY, tx
    });
    const wasteLink = {
        sourceMaterialId: materialId,
        supplierId,
        presentationId: material.presentation.id,
        unitMeasureId: material.unitMeasure.id,
        base: material.base,
        height: remaining,
        coneWeightKg: null,
        totalWeightKg: null
    };
    let waste = await tx.waste.findFirst({
        where: wasteLink,
        select: { id: true }
    });
    if (!waste) {
        waste = await tx.waste.create({
            data: {
                name: material.name,
                ...wasteLink,
                maxUnitCost: unitCost
            }
        });
    }
    return registerWasteStockEntry({
        tx, waste, userId, referenceNumber, quantity: 1, cost: { unitCost },
        observations: `Sobrante de corte en ${issue.referenceNumber}, rollo ${group.rollGroup}.`
    });
};

export const applyGoodsIssueRollCuts = async ({ tx, issue, strips, movements, userId }) => {
    const groups = groupStrips(strips);
    const pairs = uniquePairs([...movements, ...groups]);
    await lockSupplierMaterialsForIssue({ tx, pairs, supplyImmediately: true });
    const lockedOffers = await loadOffers({ tx, pairs });
    const lockedByKey = new Map(lockedOffers.map(offer => [keyFor(offer), offer]));

    const sourceDetails = groups.map(group => {
        const source = lockedByKey.get(keyFor(group));
        if (!source) throw new IssueRollCutConflict();
        if (!source.isActive) throw new MaterialInactiveConflict();
        if (!source.supplier.isActive) throw new SupplierInactiveConflict();
        group.material = source.material;
        group.unitCost = source.maxUnitCost;
        for (const strip of group.strips) {
            assertMaterialDetailMatchesInventory(strip, source.material);
        }
        group.remaining = normalizeDecimal(Number(source.material.height) - group.length);
        if (group.remaining < 0) {
            throw new IssueRollCutConflict('Las tiras asignadas al mismo rollo superan su largo disponible.');
        }
        return {
            movementDetailId: group.sourceMovementDetailId,
            ...stockPair(group),
            quantity: 1,
            cost: { unitCost: group.unitCost }
        };
    });
    await applyInventoryMovement({
        tx,
        reference: { goodsIssueId: issue.id },
        details: [...movements, ...sourceDetails],
        movementType: INVENTORY_MOVEMENT_TYPES.ISSUE,
        supplierMaterials: lockedOffers
    });

    for (const group of groups) {
        const remainder = group.remaining > 0
            ? await registerWasteRemainder({ tx, issue, group, userId })
            : null;
        const count = await createGoodsIssueRollCut({
            tx,
            goodsIssueId: issue.id,
            rollGroup: group.rollGroup,
            detailIds: group.strips.map(({ id }) => id),
            sourceMovementDetailId: group.sourceMovementDetailId,
            wasteStockEntryId: remainder?.id
        });
        if (count !== group.strips.length) throw new GoodsIssueDetailNotFound();
    }
    return groups.some(group => group.remaining > 0);
};

export const returnGoodsIssueStrip = async ({ tx, detail, goodsIssueId, sourceMovementDetailId }) => {
    const source = detail.rollCut?.sourceMovementDetail;
    if (!source?.cost || (sourceMovementDetailId && sourceMovementDetailId.toLowerCase() !== source.id)) {
        throw new IssueRollCutConflict('La tira debe devolverse contra su corte de origen.');
    }

    const materialId = await resolveStockPieceMaterialId({
        tx, material: source.material, height: detail.quantity
    });
    const piece = { materialId, supplierId: source.supplierId };
    await ensureOffers({ tx, pieces: [piece] });
    const offers = await loadOffers({ tx, pairs: [piece] });
    return applyPieceEntries({
        tx, goodsIssueId, offers,
        pieces: [{
            ...piece,
            goodsIssueDetailId: detail.id,
            quantity: 1,
            cost: { unitCost: source.cost.unitCost },
            returnAllocations: [{ sourceMovementDetailId: source.id, quantity: detail.quantity }]
        }]
    });
};
