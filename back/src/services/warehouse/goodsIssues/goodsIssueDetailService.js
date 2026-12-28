import {
    GoodsIssueDetailNotFound,
    GoodsIssueNotFound,
    GoodsIssueNotPendingConflict,
    GoodsIssueUpdateDatabaseError
} from '../../../errors/warehouse/goodsIssueError.js';
import { executeDocumentOperation } from '../documentOperationService.js';
import { GoodsIssueMissingMaxUnitCost } from '../../../errors/inventory/stockError.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { lockGoodsIssue } from '../../../repository/warehouse/documentLockRepository.js';
import { updateGoodsIssueDetails as persistGoodsIssueDetails } from '../../../repository/warehouse/issueDetailRepository.js';
import { createServiceLogger } from '../../../utils/logger.js';
import { FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import { INVENTORY_MOVEMENT_TYPES } from '../../../constants/inventory.js';
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { executeServiceOperation } from '../../serviceErrorHandler.js';
import { applyInventoryMovement } from '../../inventory/movementService.js';
import { findFulfillmentStatusIdsByName } from '../fulfillmentStatusService.js';
import { resolveIssueFulfillmentStatus } from '../issues/issueFulfillmentRules.js';
import { resolveIssueSupplyChange } from '../issues/issueSupplyRules.js';
import { buildGoodsIssueContextWhere } from './goodsIssueHelpers.js';
import { GOODS_ISSUE_DETAIL_SELECT } from './goodsIssueDetailSelect.js';
import { resolveGoodsIssueDetailFulfillmentStatusName } from './goodsIssueFulfillmentRules.js';
import { getMaterialDetailSpecification } from '../materials/materialDocumentSnapshot.js';
import { isRollPresentation } from '../../../shared/inventory/wasteMeasurements.js';
import { applyGoodsIssueRollCuts } from './goodsIssueRollCutService.js';

import { allocateConsumableIssueStock } from '../consumables/consumableStockService.js';

const serviceLogger = createServiceLogger('warehouse.goodsIssues.goodsIssueDetailService');

export const supplyGoodsIssue = async ({ id, goodsIssueDto, type, tx, userId }) => {
    await lockGoodsIssue({ tx, id });
    const issue = await tx.goodsIssue.findUnique({
        where: { id, ...buildGoodsIssueContextWhere(type) },
        select: {
            id: true,
            referenceNumber: true,
            fulfillmentStatus: { select: { name: true } },
            details: {
                select: {
                    id: true,
                    materialId: true,
                    materialSpecification: true,
                    material: { select: { presentation: { select: { name: true } } } },
                    supplierId: true,
                    materialName: true,
                    maxUnitCost: true,
                    quantity: true,
                    rollGroup: true,
                    convertedQuantity: true,
                    suppliedQuantity: true,
                    returnedQuantity: true,
                    isSupplied: true,
                    fulfillmentStatusId: true
                }
            }
        }
    });
    if (!issue) throw new GoodsIssueNotFound();
    if (![FULFILLMENT_STATUS_NAMES.PENDING, FULFILLMENT_STATUS_NAMES.PARTIAL].includes(issue.fulfillmentStatus.name)) {
        throw new GoodsIssueNotPendingConflict();
    }

    const requested = goodsIssueDto.details ?? [];
    const currentById = new Map(issue.details.map(detail => [detail.id, detail]));
    const statusIds = await findFulfillmentStatusIdsByName({
        tx,
        names: Object.values(FULFILLMENT_STATUS_NAMES)
    });
    const updates = [];
    const movements = [];
    const strips = [];

    for (const detail of requested) {
        const current = currentById.get(detail.id);
        if (!current) throw new GoodsIssueDetailNotFound();

        // Consumir el id valida pertenencia y duplicados en el mismo recorrido.
        currentById.delete(detail.id);
        const change = resolveIssueSupplyChange({
            current: { ...current, material: getMaterialDetailSpecification(current) },
            requested: detail
        });
        if (!change) continue;

        const { data, quantityToSupply } = change;
        if (quantityToSupply > 0) {
            if (current.supplierId && !(Number(current.maxUnitCost) > 0)) {
                throw new GoodsIssueMissingMaxUnitCost({ materialName: current.materialName });
            }
            data.fulfillmentStatusId = statusIds.get(resolveGoodsIssueDetailFulfillmentStatusName({ ...current, ...data }));
            if (current.rollGroup != null) {
                if (current.isSupplied || quantityToSupply !== Number(current.quantity)) throw new IssueRollCutConflict();
                current.rollGroup = detail.rollGroup ?? current.rollGroup;
                strips.push(current);
            } else {
                if (detail.rollGroup !== undefined
                    || (type === MATERIAL_TYPES.MATERIAL
                        && isRollPresentation(getMaterialDetailSpecification(current).presentation?.name)
                        && Number.isInteger(Number(current.quantity))
                        && Number.isInteger(Number(current.suppliedQuantity ?? 0))
                        && !Number.isInteger(quantityToSupply))) {
                    throw new IssueRollCutConflict('La cantidad de rollos completos debe ser entera.');
                }
                movements.push({
                    materialId: current.materialId,
                    ...(!current.supplierId && { materialName: current.materialName }),
                    supplierId: current.supplierId,
                    goodsIssueDetailId: current.id,
                    materialSpecification: current.materialSpecification,
                    quantity: quantityToSupply
                });
            }
        }
        Object.assign(current, data);
        updates.push(current);
    }

    const updatedCount = await persistGoodsIssueDetails({ tx, id, details: updates });
    if (updatedCount !== updates.length) throw new GoodsIssueDetailNotFound();

    if (strips.length) {
        await applyGoodsIssueRollCuts({ tx, issue, strips, movements, userId });
    } else if (movements.length) {
        await applyInventoryMovement({
            tx,
            reference: { goodsIssueId: id },
            details: await allocateConsumableIssueStock({ tx, movements }),
            movementType: INVENTORY_MOVEMENT_TYPES.ISSUE
        });
    }
    const updatedIssue = await tx.goodsIssue.update({
        where: { id },
        data: {
            fulfillmentStatus: { connect: { name: resolveIssueFulfillmentStatus(issue.details) } },
            status: { connect: { name: GOODS_ISSUE_STATUS_NAMES.APPROVED } }
        },
        select: {
            id: true,
            type: true,
            updatedAt: true,
            status: true,
            fulfillmentStatus: true,
            details: { select: GOODS_ISSUE_DETAIL_SELECT }
        }
    });
    return updatedIssue;
};

export const updateGoodsIssueDetails = ({ id, goodsIssueDto, type = MATERIAL_TYPES.MATERIAL, userId, operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.goodsIssues.goodsIssueDetailService.updateGoodsIssueDetails',
    model: 'goodsIssue',
    data: { id, ...goodsIssueDto },
    fallbackError: new GoodsIssueUpdateDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'issue:supply', type, id, goodsIssueDto }
    }, tx => supplyGoodsIssue({ id, goodsIssueDto, type, tx, userId }))
});
