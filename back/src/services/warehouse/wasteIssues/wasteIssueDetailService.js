import { FULFILLMENT_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import { INVENTORY_MOVEMENT_TYPES } from '../../../constants/inventory.js';
import {
    WasteIssueDetailNotFound,
    WasteIssueMissingMaxUnitCost,
    WasteIssueNotFound,
    WasteIssueStateConflict,
    WasteIssueUpdateDatabaseError
} from '../../../errors/warehouse/wasteIssueError.js';
import { executeDocumentOperation } from '../documentOperationService.js';
import { lockWasteIssue } from '../../../repository/warehouse/documentLockRepository.js';
import { updateWasteIssueDetails as persistWasteIssueDetails } from '../../../repository/warehouse/issueDetailRepository.js';
import { createServiceLogger } from '../../../utils/logger.js';
import { executeServiceOperation } from '../../serviceErrorHandler.js';
import { applyWasteMovement } from '../wastes/wasteMovementService.js';
import { resolveIssueSupplyChange } from '../issues/issueSupplyRules.js';
import {
    resolveIssueDetailFulfillmentStatus,
    resolveIssueFulfillmentStatus
} from '../issues/issueFulfillmentRules.js';
import { findWasteIssueFulfillmentStatusIds } from './wasteIssueFulfillmentService.js';
import { normalizeWasteIssueResponse, WASTE_ISSUE_INCLUDE } from './wasteIssueHelpers.js';
import { applyWasteIssueRollCuts } from './wasteIssueRollCutService.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { isRollPresentation } from '../../../shared/inventory/wasteMeasurements.js';

const serviceLogger = createServiceLogger('warehouse.wasteIssues.wasteIssueDetailService');

export const supplyWasteIssue = async ({ id, wasteIssueDto, tx, userId }) => {
    await lockWasteIssue({ tx, id });

    const issue = await tx.wasteIssue.findUnique({
        where: { id },
        select: {
            id: true,
            referenceNumber: true,
            fulfillmentStatus: { select: { name: true } },
            details: {
                select: {
                    id: true,
                    wasteId: true,
                    materialName: true,
                    waste: { select: {
                        id: true, name: true, sourceMaterialId: true, isActive: true, base: true, height: true,
                        supplierId: true, presentationId: true, unitMeasureId: true, maxUnitCost: true,
                        presentation: { select: { name: true } },
                        unitMeasure: { select: { name: true, symbol: true } }
                    } },
                    quantity: true,
                    rollGroup: true,
                    convertedQuantity: true,
                    suppliedQuantity: true,
                    isSupplied: true,
                    fulfillmentStatusId: true
                }
            }
        }
    });

    if (!issue) throw new WasteIssueNotFound();
    if ([FULFILLMENT_STATUS_NAMES.COMPLETE, FULFILLMENT_STATUS_NAMES.CANCELED].includes(issue.fulfillmentStatus?.name)) {
        throw new WasteIssueStateConflict();
    }

    const statusIds = await findWasteIssueFulfillmentStatusIds(tx);
    const currentById = new Map(issue.details.map(detail => [detail.id, detail]));
    const updates = [];
    const supplyDetails = [];
    const strips = [];

    for (const requested of wasteIssueDto.details) {
        const detail = currentById.get(requested.id);
        if (!detail) throw new WasteIssueDetailNotFound();

        currentById.delete(requested.id);
        if (requested.quantityToSupply === undefined && (!requested.isSupplied || detail.isSupplied)) continue;

        const change = resolveIssueSupplyChange({ current: detail, requested });
        if (!change) continue;

        if (requested.rollGroup !== undefined && detail.rollGroup == null) throw new IssueRollCutConflict();
        if (detail.rollGroup == null && isRollPresentation(detail.waste.presentation?.name)
            && Number.isInteger(Number(detail.quantity)) && Number.isInteger(Number(detail.suppliedQuantity))
            && !Number.isInteger(change.quantityToSupply)) {
            throw new IssueRollCutConflict('La cantidad de rollos completos debe ser entera.');
        }
        if (detail.rollGroup != null && change.quantityToSupply > 0
            && (!detail.waste.isActive || change.quantityToSupply !== Number(detail.quantity))) {
            throw new IssueRollCutConflict('Surta el largo completo de cada tira de una merma activa.');
        }
        if (change.quantityToSupply > 0 && !(Number(detail.waste.maxUnitCost) > 0)) {
            throw new WasteIssueMissingMaxUnitCost({ materialName: detail.materialName });
        }

        Object.assign(detail, change.data);
        detail.fulfillmentStatusId = statusIds.get(resolveIssueDetailFulfillmentStatus(detail));
        updates.push(detail);
        if (detail.rollGroup != null) {
            if (change.quantityToSupply > 0) {
                detail.rollGroup = requested.rollGroup ?? detail.rollGroup;
                strips.push(detail);
            }
            continue;
        }
        supplyDetails.push({
            wasteId: detail.wasteId,
            wasteIssueDetailId: detail.id,
            materialName: detail.materialName,
            quantity: change.quantityToSupply,
            convertedQuantity: Number(detail.convertedQuantity) * change.quantityToSupply / Number(detail.quantity)
        });
    }

    const updatedCount = await persistWasteIssueDetails({ tx, id, details: updates });
    if (updatedCount !== updates.length) throw new WasteIssueDetailNotFound();

    if (strips.length) {
        await applyWasteIssueRollCuts({ tx, issue, strips, movements: supplyDetails, userId });
    } else {
        await applyWasteMovement({
            tx, reference: { wasteIssueId: id }, details: supplyDetails,
            movementType: INVENTORY_MOVEMENT_TYPES.ISSUE
        });
    }

    const updatedIssue = await tx.wasteIssue.update({
        where: { id },
        data: { fulfillmentStatusId: statusIds.get(resolveIssueFulfillmentStatus(issue.details)) },
        include: WASTE_ISSUE_INCLUDE
    });

    return normalizeWasteIssueResponse(updatedIssue);
};

export const updateWasteIssueDetails = ({ id, wasteIssueDto, operation, userId }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.wasteIssues.wasteIssueDetailService.updateWasteIssueDetails',
    model: 'wasteIssue',
    data: { id, ...wasteIssueDto },
    fallbackError: new WasteIssueUpdateDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'waste-issue:supply', id, wasteIssueDto }
    }, tx => supplyWasteIssue({ id, wasteIssueDto, tx, userId }))
});
