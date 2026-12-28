import { lockMaterialIdentities, lockSupplierMaterialsForIssue } from '../../../../repository/warehouse/stockLockRepository.js';
import { lockGoodsIssue } from '../../../../repository/warehouse/documentLockRepository.js';
import { assertHistoricalPhysicalReturn } from '../../issues/historicalReturnRules.js';
import { resolveIssueReturnAllocations } from '../../issues/issueReturnAllocationService.js';
import { findAvailableGoodsIssueSources } from '../../../../repository/warehouse/issueDetailRepository.js';
import {
    GoodsIssueDetailNotFound,
    GoodsIssueReturnDatabaseError,
    GoodsIssueReturnQuantityConflict,
    GoodsIssueReturnStatusConflict,
    GoodsIssueReturnUnverifiedSupplierConflict
} from '../../../../errors/warehouse/goodsIssueError.js';
import { canReturnFromFulfillmentStatus, FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from '../../../../shared/constants/fulfillmentStatuses.js';
import { INVENTORY_MOVEMENT_TYPES } from '../../../../constants/inventory.js';
import { MATERIAL_TYPES } from '../../../../shared/constants/inventory.js';
import { executeDocumentOperation } from '../../documentOperationService.js';
import { normalizeDecimal } from '../../../../shared/utils/numberUtils.js';
import { createServiceLogger } from '../../../../utils/logger.js';
import { handleServiceError } from '../../../serviceErrorHandler.js';
import { applyInventoryMovement } from '../../../inventory/movementService.js';
import { buildGoodsIssueContextWhere } from '../goodsIssueHelpers.js';
import { getMaterialDetailSpecification } from '../../materials/materialDocumentSnapshot.js';
import { GOODS_ISSUE_DETAIL_SELECT } from '../goodsIssueDetailSelect.js';
import { assertPieceQuantity } from '../../../inventory/stockHelpers.js';
import { isRollPresentation } from '../../../../shared/inventory/wasteMeasurements.js';
import { MATERIAL_SPECIFICATION_SELECT } from '../../materials/materialDocumentSnapshot.js';
import { returnGoodsIssueStrip } from '../goodsIssueRollCutService.js';

const FLOAT_EPSILON = 0.000001;
const serviceLogger = createServiceLogger('warehouse.goodsIssues.goodsIssueReturnService');

export const returnGoodsIssueDetail = async ({ id, detailId, returnDto, userId, operation, type = MATERIAL_TYPES.MATERIAL }) => {
    const { returnQuantity: requestedReturnQuantityInput, observations = null } = returnDto;

    try {
        return await executeDocumentOperation({
            operation,
            command: { action: 'issue:return', type, id, detailId, returnDto }
        }, async tx => {
            await lockGoodsIssue({ tx, id });
            const detail = await tx.goodsIssueDetail.findFirst({
                where: { id: detailId, goodsIssueId: id, goodsIssue: buildGoodsIssueContextWhere(type) },
                include: { goodsIssue: { include: { fulfillmentStatus: true, status: true } },
                    fulfillmentStatus: true, material: { select: { presentation: { select: { name: true } } } },
                    rollCut: { select: { sourceMovementDetail: { select: {
                        id: true, supplierId: true, cost: true,
                        material: { select: { name: true, ...MATERIAL_SPECIFICATION_SELECT } }
                    } } } } }
            });

            if (!detail) throw new GoodsIssueDetailNotFound();
            assertHistoricalPhysicalReturn({ issue: detail.goodsIssue, returnDto });
            if (!canReturnFromFulfillmentStatus(detail.goodsIssue.fulfillmentStatus?.name)
                || detail.goodsIssue.status?.name !== GOODS_ISSUE_STATUS_NAMES.APPROVED
                || detail.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.CANCELED) {
                throw new GoodsIssueReturnStatusConflict();
            }

            assertPieceQuantity({ quantity: requestedReturnQuantityInput, item: getMaterialDetailSpecification(detail) });

            const totalSuppliedQuantity = normalizeDecimal(detail.suppliedQuantity ?? 0);
            const currentTotalReturnedQuantity = normalizeDecimal(detail.returnedQuantity ?? 0);
            const requestedReturnQuantity = normalizeDecimal(requestedReturnQuantityInput);
            const newTotalReturnedQuantity = normalizeDecimal(currentTotalReturnedQuantity + requestedReturnQuantity);
            const availableReturnQuantity = normalizeDecimal(totalSuppliedQuantity - currentTotalReturnedQuantity);
            const isStrip = detail.rollGroup != null;
            const isWholeRoll = type === MATERIAL_TYPES.MATERIAL && !isStrip
                && isRollPresentation(getMaterialDetailSpecification(detail).presentation?.name)
                && Number.isInteger(Number(detail.quantity)) && Number.isInteger(availableReturnQuantity);

            if (
                requestedReturnQuantity <= FLOAT_EPSILON
                || requestedReturnQuantity > availableReturnQuantity
                || newTotalReturnedQuantity > totalSuppliedQuantity
                || (isStrip && requestedReturnQuantity !== availableReturnQuantity)
                || (isWholeRoll && !Number.isInteger(requestedReturnQuantity))
            ) {
                throw new GoodsIssueReturnQuantityConflict();
            }

            const pricedSources = isStrip ? [] : await findAvailableGoodsIssueSources({ tx, issueDetailId: detail.id });
            const verifiedQuantity = detail.supplierId
                ? availableReturnQuantity
                : normalizeDecimal(pricedSources.reduce((sum, source) => sum + Number(source.quantity), 0));
            if (!detail.supplierId && requestedReturnQuantity > verifiedQuantity) {
                throw new GoodsIssueReturnUnverifiedSupplierConflict();
            }
            const returnAllocations = isStrip ? [] : resolveIssueReturnAllocations({
                pricedSources,
                availableQuantity: verifiedQuantity,
                returnQuantity: requestedReturnQuantity,
                sourceMovementDetailId: returnDto.sourceMovementDetailId
            });
            const stockEntry = {
                materialId: detail.materialId,
                goodsIssueDetailId: detail.id,
                materialSpecification: detail.materialSpecification
            };
            let entries;
            if (detail.supplierId) {
                entries = [{ ...stockEntry, supplierId: detail.supplierId, quantity: requestedReturnQuantity, returnAllocations }];
            } else {
                if (!returnAllocations.length) throw new GoodsIssueReturnUnverifiedSupplierConflict();
                const sourceById = new Map(pricedSources.map(source => [source.id, source]));
                entries = returnAllocations.map(allocation => {
                    const source = sourceById.get(allocation.sourceMovementDetailId);
                    return {
                        ...stockEntry,
                        supplierId: source.supplierId,
                        quantity: allocation.quantity.toNumber(),
                        returnAllocations: [allocation]
                    };
                });
                await lockMaterialIdentities({ tx, materialIds: [detail.materialId] });
                await lockSupplierMaterialsForIssue({ tx, pairs: entries, supplyImmediately: true });
            }
            const movement = isStrip ? await returnGoodsIssueStrip({
                tx, detail, goodsIssueId: id, sourceMovementDetailId: returnDto.sourceMovementDetailId
            }) : await applyInventoryMovement({
                tx,
                reference: { goodsIssueId: id },
                details: entries,
                movementType: INVENTORY_MOVEMENT_TYPES.ENTRY
            });
            const updatedDetail = await tx.goodsIssueDetail.update({
                where: { id: detail.id },
                data: { returnedQuantity: newTotalReturnedQuantity },
                select: GOODS_ISSUE_DETAIL_SELECT
            });
            await tx.goodsIssue.update({
                where: { id, ...buildGoodsIssueContextWhere(type) },
                data: { updatedAt: new Date() }
            });

            const goodsIssueReturn = await tx.goodsIssueReturn.create({
                data: {
                    goodsIssueId: id,
                    goodsIssueDetailId: detail.id,
                    movementDetailId: movement.details[0]?.id || null,
                    ...(!detail.supplierId && { movementId: movement.id }),
                    returnedById: userId,
                    materialId: detail.materialId,
                    materialName: detail.materialName,
                    supplierId: detail.supplierId,
                    currentTotalReturnedQuantity,
                    newTotalReturnedQuantity,
                    observations
                },
                include: { movementDetail: true, returnedBy: true }
            });

            return { ...goodsIssueReturn, detail: updatedDetail };
        });
    } catch (error) {
        handleServiceError({
            logger: serviceLogger,
            error,
            operation: 'warehouse.goodsIssues.goodsIssueReturnService.returnGoodsIssueDetail',
            model: 'goodsIssueReturn',
            data: { id, detailId, ...returnDto },
            fallbackError: new GoodsIssueReturnDatabaseError()
        });
    }
};
