import {
    WasteIssueAdvisorNotFound,
    WasteIssueClientAdvisorConflict,
    WasteIssueDuplicateWasteConflict,
    WasteIssueMissingMaxUnitCost,
    WasteIssueProjectNumberConflict,
    WasteIssueRequesterNotFound,
    WasteIssueWasteUnavailableConflict
} from '../../../errors/warehouse/wasteIssueError.js';
import { GOODS_ISSUE_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import { HISTORICAL_DELIVERY_SELECT } from '../issues/historicalDeliverySelect.js';
import { resolveIssueHeaderData } from '../issues/issueHeaderService.js';
import { calculateConvertedQuantity } from '../../../shared/inventory/stockQuantity.js';
import { floorCost } from '../../../shared/utils/numberUtils.js';
import { isRollPresentation, isSquareMeterUnitMeasure } from '../../../shared/inventory/wasteMeasurements.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { assertPieceQuantity } from '../../inventory/stockHelpers.js';

const normalizeWasteIssueDetailResponse = ({ rollCut, ...detail }) => ({
    ...detail,
    ...(rollCut?.sourceMovementDetail?.cost && {
        suppliedUnitCost: rollCut.sourceMovementDetail.cost.unitCost,
        suppliedMaxUnitCost: rollCut.sourceMovementDetail.cost.unitCost,
        deliveredAmount: floorCost([
            detail.convertedQuantity, rollCut.sourceMovementDetail.cost.unitCost,
            Number(detail.suppliedQuantity) - Number(detail.returnedQuantity)
        ], 2, detail.quantity)
    }),
    projectConvertedQuantity: detail.projectConvertedQuantity ?? null,
    convertedQuantityDifference: detail.convertedQuantityDifference ?? null
});

export const normalizeWasteIssueResponse = issue => issue && ({
    ...issue,
    ...(issue.details && { details: issue.details.map(normalizeWasteIssueDetailResponse) })
});

export const WASTE_ISSUE_INCLUDE = {
    historicalDeliveryBatch: { select: HISTORICAL_DELIVERY_SELECT },
    createdBy: { select: { id: true, name: true } },
    status: { select: { id: true, name: true } },
    fulfillmentStatus: { select: { id: true, name: true } },
    department: { select: { id: true, name: true } },
    requester: { select: { id: true, fullName: true } },
    client: { select: { id: true, name: true } },
    advisor: { select: { id: true, fullName: true } },
    details: {
        orderBy: { createdAt: 'asc' },
        include: {
            fulfillmentStatus: { select: { id: true, name: true } },
            rollCut: { select: { sourceMovementDetail: { select: { cost: { select: { unitCost: true } } } } } },
            waste: {
                include: {
                    presentation: true,
                    unitMeasure: true
                }
            }
        }
    }
};

const WASTE_ISSUE_HEADER_ERROR_TYPES = {
    RequesterNotFound: WasteIssueRequesterNotFound,
    AdvisorNotFound: WasteIssueAdvisorNotFound,
    ClientAdvisorConflict: WasteIssueClientAdvisorConflict,
    ProjectNumberConflict: WasteIssueProjectNumberConflict
};

export const resolveWasteIssueHeaderData = async ({ tx, dto, accesses, updateTarget }) => {

    const { requesterId, advisorId, departmentId, clientId, ...issueData } = dto;

    return resolveIssueHeaderData({
        tx,
        requesterId,
        advisorId,
        departmentId,
        clientId,
        issueData, accesses, updateTarget,
        statusName: GOODS_ISSUE_STATUS_NAMES.APPROVED,
        errorTypes: WASTE_ISSUE_HEADER_ERROR_TYPES
    });
};

export const assertWasteRollCanBeCut = (waste, length) => {
    if (!waste.sourceMaterialId || !isRollPresentation(waste.presentation?.name)
        || !isSquareMeterUnitMeasure(waste.unitMeasure)
        || !(Number(waste.base) > 0) || !(Number(length) > 0)
        || !(Number(waste.height) >= Number(length))) {
        throw new IssueRollCutConflict('El corte requiere una merma de rollo vinculada a su artículo, con medidas en m² y largo suficiente.');
    }
};

export const assertDistinctWholeWastes = (details, previous = []) => {
    const ids = new Set(previous.filter(detail => detail.rollGroup == null).map(detail => detail.wasteId.toLowerCase()));
    for (const detail of details) {
        if (detail.rollGroup != null) continue;
        const id = detail.wasteId.toLowerCase();
        if (ids.has(id)) throw new WasteIssueDuplicateWasteConflict();
        ids.add(id);
    }
};

const createWasteIssueDetailSnapshot = ({ waste, detail, fulfillmentStatusId, previous, supplyImmediately }) => {
    assertPieceQuantity({ quantity: detail.quantity, item: waste });
    if (detail.rollGroup != null) assertWasteRollCanBeCut(waste, detail.quantity);
    else if (isRollPresentation(waste.presentation?.name) && !Number.isInteger(Number(detail.quantity))) {
        throw new IssueRollCutConflict('La cantidad de rollos completos debe ser entera.');
    }

    return {
        materialName: previous?.materialName ?? waste.name,
        supplierName: previous?.supplierName || waste.supplier.tradeName,
        quantity: detail.quantity,
        ...(detail.rollGroup != null && { rollGroup: detail.rollGroup }),
        ...(supplyImmediately && detail.projectConvertedQuantity !== undefined && {
            projectConvertedQuantity: detail.projectConvertedQuantity
        }),
        maxUnitCost: previous ? (previous.maxUnitCost ?? null) : waste.maxUnitCost,
        convertedQuantity: calculateConvertedQuantity({
            quantity: detail.quantity,
            base: waste.base,
            height: detail.rollGroup == null ? waste.height : 1
        }),
        waste: {
            connect: { id: waste.id }
        },
        fulfillmentStatus: {
            connect: { id: fulfillmentStatusId }
        }
    };
};

export const buildWasteIssueDetails = async ({ tx, details, fulfillmentStatusId, previousDetails = [], supplyImmediately = false }) => {

    assertDistinctWholeWastes(details);
    const uniqueIds = new Set(details.map(detail => detail.wasteId.toLowerCase()));

    const wastes = await tx.waste.findMany({
        where: { id: { in: [...uniqueIds] }, isActive: true },
        select: {
            id: true, name: true, base: true, height: true, maxUnitCost: true, sourceMaterialId: true,
            presentation: { select: { name: true } },
            unitMeasure: { select: { name: true, symbol: true } },
            supplier: { select: { tradeName: true } }
        }
    });

    if (wastes.length !== uniqueIds.size) {
        throw new WasteIssueWasteUnavailableConflict();
    }

    const byId = new Map(wastes.map(waste => [waste.id, waste]));
    const previousById = new Map(previousDetails.filter(detail => detail.rollGroup == null)
        .map(detail => [detail.wasteId, detail]));

    for (const waste of wastes) {
        if (!(Number(waste.maxUnitCost) > 0)) {
            throw new WasteIssueMissingMaxUnitCost({ materialName: waste.name });
        }
    }

    return details.map(detail => createWasteIssueDetailSnapshot({
        waste: byId.get(detail.wasteId.toLowerCase()),
        detail,
        previous: detail.rollGroup == null ? previousById.get(detail.wasteId.toLowerCase()) : null,
        fulfillmentStatusId,
        supplyImmediately
    }));
};
