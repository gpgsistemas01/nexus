import { getDb } from "../../repository/baseRepository.js";
import { buildStockKey, parseStockKey } from '../../utils/formattersUtils.js';
import { normalizeDecimal } from '../../shared/utils/numberUtils.js';
import { buildInventoryMovementDetail, buildStockUpdateSummary } from "./movementHelpers.js";
import {
    findSupplierMaterialsForStockMovement,
    updateSupplierMaterialStock
} from "../warehouse/materials/supplierMaterialStockService.js";
import { INVENTORY_MOVEMENT_TYPES } from '../../constants/inventory.js';
import { assertMaterialDetailMatchesInventory } from '../warehouse/materials/materialDocumentSnapshot.js';

export const createInventoryMovement = ({
    tx = null,
    reference = {},
    details,
    movementType
}) => {
    const db = getDb(tx);

    return db.inventoryMovement.create({
        data: {
            ...reference,
            type: movementType,
            details: { create: details }
        },
        include: { details: true }
    });
};

export const applyInventoryMovement = async ({
    tx,
    reference = {},
    details,
    movementType,
    supplierMaterials
}) => {
    const { grouped } = buildStockUpdateSummary({ details });
    const includeSpecification = details.some(detail => detail.materialSpecification);
    const offers = supplierMaterials ?? await findSupplierMaterialsForStockMovement({
        tx,
        where: { OR: [...grouped.keys()].map(parseStockKey) },
        includeSpecification
    });
    const supplierMaterialsByKey = new Map(offers.map(offer => [
        buildStockKey(offer.materialId, offer.supplierId),
        offer
    ]));
    if (includeSpecification) {
        for (const detail of details) {
            if (!detail.materialSpecification) continue;
            const offer = supplierMaterialsByKey.get(buildStockKey(detail.materialId, detail.supplierId));
            if (offer) assertMaterialDetailMatchesInventory(detail, offer.material);
        }
    }
    const isIssue = movementType === INVENTORY_MOVEMENT_TYPES.ISSUE;
    const offerCostsRequired = isIssue ? new Set(details.filter(detail => !detail.cost)
        .map(detail => buildStockKey(detail.materialId, detail.supplierId))) : undefined;
    const balances = await updateSupplierMaterialStock({
        tx, grouped, movementType, supplierMaterialsByKey, offerCostsRequired
    });
    const movementDetails = details.map(detail => {
        const key = buildStockKey(detail.materialId, detail.supplierId);
        const balance = balances.get(key);
        const quantity = normalizeDecimal(isIssue ? -detail.quantity : detail.quantity);
        const previousStock = balance.previousStock;
        const newStock = normalizeDecimal(previousStock + quantity);
        balance.previousStock = newStock;
        const cost = detail.cost ?? (isIssue && detail.goodsIssueDetailId
            ? { unitCost: balance.maxUnitCost }
            : undefined);

        return buildInventoryMovementDetail({
            ...detail,
            quantity,
            previousStock,
            newStock,
            cost
        });
    });

    return createInventoryMovement({ tx, reference, details: movementDetails, movementType });
};
