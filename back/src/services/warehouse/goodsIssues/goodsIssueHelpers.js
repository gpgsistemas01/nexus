import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { GoodsIssueNotFound } from '../../../errors/warehouse/goodsIssueError.js';
import { IssueRollCutConflict } from '../../../errors/warehouse/issueSupplyError.js';
import { MaterialInactiveConflict, MaterialNotFound } from "../../../errors/warehouse/materialError.js";
import { SupplierInactiveConflict } from "../../../errors/warehouse/supplierError.js";
import { GoodsIssueMissingMaxUnitCost } from "../../../errors/inventory/stockError.js";
import { buildStockKey } from '../../../utils/formattersUtils.js';
import { calculateConvertedQuantity } from '../../../shared/inventory/stockQuantity.js';
import { isRollPresentation, isSquareMeterUnitMeasure } from '../../../shared/inventory/wasteMeasurements.js';
import { assertPieceQuantity } from "../../inventory/stockHelpers.js";
import { findSupplierMaterialsSnapshot } from "../materials/supplierMaterialService.js";
import { lockMaterialIdentities, lockSupplierMaterialsForIssue } from '../../../repository/warehouse/stockLockRepository.js';
import { assertMaterialDetailMatchesInventory, createMaterialSpecification, materialDocumentDetailsWhere } from '../materials/materialDocumentSnapshot.js';

export const buildGoodsIssueContextWhere = (type = MATERIAL_TYPES.MATERIAL) => {
    if (!Object.values(MATERIAL_TYPES).includes(type)) throw new GoodsIssueNotFound();

    return {
        type,
        details: materialDocumentDetailsWhere(type)
    };
};

export const buildGoodsIssueDetails = async ({
    tx,
    details,
    initialFulfillmentStatusId = null,
    type = MATERIAL_TYPES.MATERIAL,
    supplyImmediately = false,
    previousDetails = []
}) => {

    const pairs = [
        ...new Map(
            details.map(detail => [
                buildStockKey(detail.materialId, detail.supplierId),
                {
                    materialId: detail.materialId,
                    supplierId: detail.supplierId
                }
            ])
        ).values()
    ];

    await lockMaterialIdentities({ tx, materialIds: [...new Set(pairs.map(pair => pair.materialId))] });

    // El surtido de cortes adquiere juntos los bloqueos de origen y destino.
    if (!supplyImmediately || !details.some(detail => detail.rollGroup != null)) {
        const locked = await lockSupplierMaterialsForIssue({ tx, pairs, supplyImmediately });
        if (locked.length !== pairs.length) throw new MaterialNotFound();
    }
    const supplierMaterials = await findSupplierMaterialsSnapshot({ tx, pairs });

    const spMap = new Map(
        supplierMaterials.map(sp => [
            buildStockKey(sp.material.id, sp.supplier.id),
            sp
        ])
    );
    const previousByPair = new Map(previousDetails.map(detail => [
        buildStockKey(detail.materialId, detail.supplierId), detail
    ]));

    return details.map(({ materialId, quantity, supplierId, presentationId, rollGroup, projectConvertedQuantity }) => {

        const key = buildStockKey(materialId, supplierId);
        const sp = spMap.get(key);
        const previous = previousByPair.get(key);

        if (!sp || sp.material.type !== type) throw new MaterialNotFound();
        if (previous) assertMaterialDetailMatchesInventory(previous, sp.material);
        if (!sp.isActive) throw new MaterialInactiveConflict();
        if (!sp.supplier.isActive) throw new SupplierInactiveConflict();

        if (presentationId && sp.material.presentation?.id !== presentationId) throw new MaterialNotFound();

        assertPieceQuantity({ quantity, item: sp.material });

        const { name, base, height } = sp.material;
        const isRoll = type === MATERIAL_TYPES.MATERIAL && isRollPresentation(sp.material.presentation?.name);
        if (rollGroup != null && (!isRoll
            || !isSquareMeterUnitMeasure(sp.material.unitMeasure) || !(Number(base) > 0)
            || !(Number(height) > 0) || quantity > Number(height))) {
            throw new IssueRollCutConflict();
        }
        if (isRoll && rollGroup == null && !Number.isInteger(quantity)
            && Number(previous?.quantity) !== quantity) {
            throw new IssueRollCutConflict('Capture rollos completos con una cantidad entera o seleccione Cortar tira.');
        }
        const { maxUnitCost } = sp;
        const convertedQuantity = calculateConvertedQuantity({
            quantity,
            base,
            height: rollGroup == null ? height : 1
        });

        if (!(Number(maxUnitCost) > 0)) {
            throw new GoodsIssueMissingMaxUnitCost({
                materialName: name,
                height,
                base,
                supplierName: sp.supplier.tradeName
            });
        }

        return {
            materialId,
            supplierId,
            quantity,
            ...(rollGroup != null && { rollGroup }),
            convertedQuantity,
            ...(supplyImmediately && projectConvertedQuantity !== undefined && { projectConvertedQuantity }),
            maxUnitCost,
            materialName: previous?.materialName ?? name,
            supplierName: previous?.supplierName || sp.supplier.tradeName,
            ...(previous?.materialSpecification && {
                materialType: previous.materialType,
                materialSpecification: previous.materialSpecification
            }),
            ...(rollGroup != null && !previous?.materialSpecification && {
                materialType: sp.material.type,
                materialSpecification: createMaterialSpecification(sp.material)
            }),
            ...(initialFulfillmentStatusId ? { fulfillmentStatusId: initialFulfillmentStatusId } : {})
        };
    });
}
