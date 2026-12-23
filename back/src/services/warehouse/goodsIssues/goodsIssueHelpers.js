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
import { summarizeConsumableOffers } from "../consumables/consumableStockService.js";
import { MATERIAL_SPECIFICATION_SELECT, assertMaterialDetailMatchesInventory, createMaterialSpecification, materialDocumentDetailsWhere } from '../materials/materialDocumentSnapshot.js';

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

    const isGeneral = type === MATERIAL_TYPES.CONSUMABLE;
    // Cada partida nueva de consumibles se identifica por artículo.
    if (isGeneral) details = details.map(detail => ({ ...detail, supplierId: null }));

    const pairs = [
        ...new Map(
            details.filter(detail => detail.supplierId).map(detail => [
                buildStockKey(detail.materialId, detail.supplierId),
                {
                    materialId: detail.materialId,
                    supplierId: detail.supplierId
                }
            ])
        ).values()
    ];

    const materialIds = [...new Set(details.map(detail => detail.materialId))];
    await lockMaterialIdentities({ tx, materialIds });

    // El surtido de cortes adquiere juntos los bloqueos de origen y destino.
    if (pairs.length && (!supplyImmediately || !details.some(detail => detail.rollGroup != null))) {
        const locked = await lockSupplierMaterialsForIssue({ tx, pairs, supplyImmediately });
        if (locked.length !== pairs.length) throw new MaterialNotFound();
    }
    const supplierMaterials = isGeneral ? [] : await findSupplierMaterialsSnapshot({ tx, pairs });
    const materials = isGeneral ? await tx.material.findMany({
        where: { id: { in: materialIds }, type },
        select: { id: true, name: true, ...MATERIAL_SPECIFICATION_SELECT }
    }) : [];
    const costSummaries = isGeneral ? await summarizeConsumableOffers({ db: tx, materialIds }) : [];
    const articleById = new Map(materials.map(material => [material.id, material]));
    const costById = new Map(costSummaries.map(row => [row.materialId, row._max.maxUnitCost]));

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
        const material = isGeneral ? articleById.get(materialId) : sp?.material;
        const previous = previousByPair.get(key);

        if (material?.type !== type) throw new MaterialNotFound();
        if (previous) assertMaterialDetailMatchesInventory(previous, material);
        if (!(isGeneral ? costById.has(materialId) : sp.isActive)) throw new MaterialInactiveConflict();
        if (sp && !sp.supplier.isActive) throw new SupplierInactiveConflict();

        if (presentationId && material.presentation?.id !== presentationId) throw new MaterialNotFound();

        assertPieceQuantity({ quantity, item: material });

        const { name, base, height } = material;
        const isRoll = type === MATERIAL_TYPES.MATERIAL && isRollPresentation(material.presentation?.name);
        if (rollGroup != null && (!isRoll
            || !isSquareMeterUnitMeasure(material.unitMeasure) || !(Number(base) > 0)
            || !(Number(height) > 0) || quantity > Number(height))) {
            throw new IssueRollCutConflict();
        }
        if (isRoll && rollGroup == null && !Number.isInteger(quantity)
            && Number(previous?.quantity) !== quantity) {
            throw new IssueRollCutConflict('Capture rollos completos con una cantidad entera o seleccione Cortar tira.');
        }
        const maxUnitCost = isGeneral ? costById.get(materialId) : sp.maxUnitCost;
        const supplierName = sp?.supplier.tradeName ?? '';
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
                supplierName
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
            supplierName: previous?.supplierName || supplierName,
            ...(previous?.materialSpecification && {
                materialType: previous.materialType,
                materialSpecification: previous.materialSpecification
            }),
            ...((isGeneral || rollGroup != null) && !previous?.materialSpecification && {
                materialType: material.type,
                materialSpecification: createMaterialSpecification(material)
            }),
            ...(initialFulfillmentStatusId ? { fulfillmentStatusId: initialFulfillmentStatusId } : {})
        };
    });
}
