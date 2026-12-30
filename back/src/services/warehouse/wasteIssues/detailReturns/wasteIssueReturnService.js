import { lockWasteIssue } from '../../../../repository/warehouse/documentLockRepository.js';
import { assertHistoricalPhysicalReturn } from '../../issues/historicalReturnRules.js';
import { resolveIssueReturnAllocations } from '../../issues/issueReturnAllocationService.js';
import { findAvailableWasteIssueSources } from '../../../../repository/warehouse/issueDetailRepository.js';
import { canReturnFromFulfillmentStatus, FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from '../../../../shared/constants/fulfillmentStatuses.js';
import {
    WasteIssueDetailNotFound,
    WasteIssueReturnDatabaseError,
    WasteIssueReturnQuantityConflict,
    WasteIssueReturnStatusConflict
} from '../../../../errors/warehouse/wasteIssueError.js';
import { executeDocumentOperation } from '../../documentOperationService.js';
import { createServiceLogger } from '../../../../utils/logger.js';
import { executeServiceOperation } from '../../../serviceErrorHandler.js';
import { applyWasteMovement } from '../../wastes/wasteMovementService.js';
import { INVENTORY_MOVEMENT_TYPES } from '../../../../constants/inventory.js';
import { assertPieceQuantity } from '../../../inventory/stockHelpers.js';
import { roundTo } from '../../../../shared/utils/numberUtils.js';
import { buildWasteStripReturnMovement } from '../wasteIssueRollCutService.js';

const serviceLogger = createServiceLogger('warehouse.wasteIssues.wasteIssueReturnService');

const returnWasteIssueDetailInTransaction = async ({ tx, id, detailId, returnDto, userId }) => {
    await lockWasteIssue({ tx, id });
    const detail = await tx.wasteIssueDetail.findFirst({
        where: { id: detailId, wasteIssueId: id },
        include: { wasteIssue: { include: { fulfillmentStatus: true, status: true } },
            fulfillmentStatus: true,
            waste: { include: { presentation: { select: { name: true } } } },
            rollCut: { select: { sourceMovementDetail: { select: { id: true, cost: true } } } }
        }
    });

    if (!detail) throw new WasteIssueDetailNotFound();
    assertHistoricalPhysicalReturn({ issue: detail.wasteIssue, returnDto });
    if (!canReturnFromFulfillmentStatus(detail.wasteIssue.fulfillmentStatus?.name)
        || detail.wasteIssue.status?.name !== GOODS_ISSUE_STATUS_NAMES.APPROVED
        || detail.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.CANCELED) {
        throw new WasteIssueReturnStatusConflict();
    }

    assertPieceQuantity({ quantity: returnDto.returnQuantity, item: detail.waste });

    const returnedQuantity = Number(detail.returnedQuantity);
    const suppliedQuantity = Number(detail.suppliedQuantity);
    const returnQuantity = roundTo(returnDto.returnQuantity);
    const availableQuantity = roundTo(suppliedQuantity - returnedQuantity);
    const isStrip = detail.rollGroup != null;

    if (returnQuantity <= 0 || returnQuantity > availableQuantity
        || (isStrip && returnQuantity !== availableQuantity)) {
        throw new WasteIssueReturnQuantityConflict();
    }

    const newTotalReturnedQuantity = roundTo(returnedQuantity + returnQuantity);
    const returnAllocations = isStrip ? [] : resolveIssueReturnAllocations({
        pricedSources: await findAvailableWasteIssueSources({ tx, issueDetailId: detail.id }),
        availableQuantity,
        returnQuantity,
        sourceMovementDetailId: returnDto.sourceMovementDetailId
    });
    const stockEntry = isStrip ? await buildWasteStripReturnMovement({
        tx, detail, sourceMovementDetailId: returnDto.sourceMovementDetailId
    }) : {
        wasteId: detail.wasteId,
        wasteIssueDetailId: detail.id,
        quantity: returnQuantity,
        convertedQuantity: Number(detail.convertedQuantity) * returnQuantity / Number(detail.quantity),
        returnAllocations
    };
    const movement = await applyWasteMovement({
        tx,
        reference: { wasteIssueId: id },
        movementType: INVENTORY_MOVEMENT_TYPES.ENTRY,
        details: [stockEntry]
    });
    const updatedDetail = await tx.wasteIssueDetail.update({
        where: { id: detail.id },
        data: { returnedQuantity: newTotalReturnedQuantity },
        include: { fulfillmentStatus: true }
    });
    await tx.wasteIssue.update({ where: { id }, data: { updatedAt: new Date() } });

    const wasteIssueReturn = await tx.wasteIssueReturn.create({
        data: {
            wasteIssueId: id,
            wasteIssueDetailId: detail.id,
            movementDetailId: movement.details[0]?.id,
            returnedById: userId,
            wasteId: stockEntry.wasteId,
            materialName: detail.materialName,
            currentTotalReturnedQuantity: returnedQuantity,
            newTotalReturnedQuantity,
            observations: returnDto.observations ?? null
        }
    });

    return { ...wasteIssueReturn, detail: updatedDetail };
};

export const returnWasteIssueDetail = ({ id, detailId, returnDto, userId, operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.wasteIssues.wasteIssueReturnService.returnWasteIssueDetail',
    model: 'wasteIssueReturn',
    data: { id, detailId, ...returnDto },
    fallbackError: new WasteIssueReturnDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'waste-issue:return', id, detailId, returnDto }
    }, tx => returnWasteIssueDetailInTransaction({ tx, id, detailId, returnDto, userId }))
});
