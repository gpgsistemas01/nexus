import { findPage } from '../../../repository/paginationRepository.js';
import { MaterialNotFound } from "../../../errors/warehouse/materialError.js";
import { getDb } from "../../../repository/baseRepository.js";
import { inventorySkuLookupSelect } from './inventorySkuService.js';
import { materialBarcodeMatch } from './materialBarcodeFilters.js';


const SUPPLIER_MATERIAL_SNAPSHOT_INCLUDE = {
    material: {
        select: {
            id: true,
            version: true,
            type: true,
            name: true,
            base: true,
            height: true,
            presentation: true,
            unitMeasure: true
        }
    },
    supplier: {
        select: {
            id: true,
            tradeName: true,
            isActive: true
        }
    }
};

const MATERIAL_USAGE_RELATIONS = [
    'wasteRolls',
    'goodsReceiptDetails',
    'goodsIssueDetails',
    'movementDetails',
    'stockAdjustmentDetails',
    'previousGoodsReceiptDetailChanges',
    'correctedGoodsReceiptDetailChanges'
];

const buildMaterialUsageFilters = () => MATERIAL_USAGE_RELATIONS.map(relation => ({
    [relation]: { some: {} }
}));

export const findMaterialsWithUsage = materialIds => getDb().material.findMany({
    where: { id: { in: materialIds }, OR: buildMaterialUsageFilters() },
    select: { id: true }
});

const withoutOfferHistory = supplierId => ({
    goodsIssueDetails: { none: { supplierId } },
    goodsReceiptDetails: { none: { goodsReceipt: { supplierId } } },
    previousGoodsReceiptDetailChanges: { none: { goodsReceipt: { supplierId } } },
    correctedGoodsReceiptDetailChanges: { none: { goodsReceipt: { supplierId } } },
    stockAdjustmentDetails: { none: { supplierId } },
    movementDetails: { none: { supplierId } },
    wasteRolls: { none: { supplierId } }
});

export const existsDeletableSupplierMaterial = async ({ tx, id, supplierId }) => Boolean(
    await tx.supplierMaterial.findFirst({
        where: { id, currentStock: 0, material: withoutOfferHistory(supplierId) },
        select: { id: true }
    })
);

const findDeletableSupplierMaterialIds = async ({ db, rows }) => {
    const candidates = [];
    for (const { id, currentStock, supplier } of rows) {
        if (Number(currentStock) === 0) {
            candidates.push({ id, material: withoutOfferHistory(supplier.id) });
        }
    }
    if (!candidates.length) return new Set();

    const deletable = await db.supplierMaterial.findMany({
        where: { currentStock: 0, OR: candidates },
        select: { id: true }
    });

    return new Set(deletable.map(({ id }) => id));
};

export const findAllSupplierMaterials = async ({
    skip= 0,
    take = 10,
    search = '',
    barcode,
    barcodePrefix,
    canReadCodes = false,
    supplierId = null,
    type = null,
    orderBy = 'id',
    orderDir = 'asc',
    onlyInStock = false,
    canReadCosts = false,
    canRemoveOffers = false
}) => {

    const where = { AND: [] };

    const nameMatch = search ? { material: { name: { contains: search, mode: 'insensitive' } } } : null;
    if (nameMatch && (!barcode || !barcodePrefix)) where.AND.push(nameMatch);

    if (supplierId) where.AND.push({
        supplierId
    });

    if (type) where.AND.push({
        material: { type }
    });

    if (barcode) {
        const { article, offer } = materialBarcodeMatch(barcode, { prefix: barcodePrefix, internalOnly: true });
        where.isActive = true;
        where.supplier = { isActive: true };
        where.OR = [
            ...article.map(match => ({ material: match })),
            ...offer,
            ...(barcodePrefix && nameMatch ? [nameMatch] : [])
        ];
    }
    if (onlyInStock) where.currentStock = { gt: 0 };
    if (where.AND.length === 0) delete where.AND;

    const db = getDb();
    const page = await findPage({
        model: db.supplierMaterial,
        totalWhere: barcode ? where : type ? { material: { type } } : undefined,
        hasFilters: Boolean(search || supplierId || onlyInStock),
        query: {
            skip,
            take,
            where,
            select: {
                id: true,
                ...(canReadCodes && inventorySkuLookupSelect(barcode, barcodePrefix)),
                version: true,
                isActive: true,
                referenceConeWeightKg: true,
                referenceRollTotalWeightKg: true,
                ...(canReadCosts && { maxUnitCost: true }),
                currentStock: true,
                minStock: true,
                convertedQuantity: true,
                convertedQuantityRounded: true,
                material: {
                    select: {
                        id: true,
                        ...(canReadCodes && inventorySkuLookupSelect(barcode, barcodePrefix)),
                        version: true,
                        name: true,
                        base: true,
                        height: true,
                        presentation: true,
                        unitMeasure: true
                    }
                },

                supplier: {
                    select: {
                        id: true,
                        tradeName: true
                    }
                }
            },
            orderBy: orderBy === 'minStock' ? { minStock: orderDir } : { material: { [orderBy]: orderDir } }
        }
    });
    const supplierMaterials = page.data;

    const sorted = supplierMaterials.sort((a, b) => {

        const isLowStockA = Number(a.currentStock) < Number(a.minStock);
        const isLowStockB = Number(b.currentStock) < Number(b.minStock);

        if (isLowStockA !== isLowStockB) return isLowStockB - isLowStockA;

        return 0;
    });

    if (!canRemoveOffers) return page;
    const deletableSupplierMaterialIds = await findDeletableSupplierMaterialIds({ db, rows: sorted });

    return {
        ...page,
        data: sorted.map(supplierMaterial => ({
            ...supplierMaterial,
            canDelete: deletableSupplierMaterialIds.has(supplierMaterial.id)
        }))
    };
}

export const SUPPLIER_MATERIAL_DETAIL_SELECT = {
    id: true,
    version: true,
    isActive: true,
    currentStock: true,
    minStock: true,
    convertedQuantity: true,
    convertedQuantityRounded: true,
    maxUnitCost: true,
    referenceConeWeightKg: true,
    referenceRollTotalWeightKg: true,
    material: {
        select: {
            id: true,
            version: true,
            type: true,
            name: true,
            base: true,
            height: true,
            presentation: true,
            unitMeasure: true
        }
    },
    supplier: {
        select: {
            id: true,
            tradeName: true,
            isActive: true
        }
    }
};

export const findSupplierMaterialByIds = async ({
    tx,
    materialId,
    supplierId
}) => {

    const db = getDb(tx);

    const supplierMaterial = await db.supplierMaterial.findUnique({
        where: {
            supplierId_materialId: {
                materialId,
                supplierId
            }
        },
        select: SUPPLIER_MATERIAL_DETAIL_SELECT
    });

    if (!supplierMaterial) throw new MaterialNotFound();

    return supplierMaterial;
};


export const findSupplierMaterialById = async ({
    tx,
    id
}) => {

    const db = getDb(tx);

    const supplierMaterial = await db.supplierMaterial.findUnique({
        where: { id },
        select: {
            id: true,
            version: true,
            isActive: true,
            currentStock: true,
            minStock: true,
            convertedQuantity: true,
            maxUnitCost: true,
            referenceConeWeightKg: true,
            referenceRollTotalWeightKg: true,
            material: {
                select: {
                    id: true,
                    version: true,
                    name: true,
                    base: true,
                    height: true,
                    presentation: true,
                    unitMeasure: true
                }
            },
            supplier: {
                select: {
                    id: true,
                    tradeName: true
                }
            }
        }
    });

    if (!supplierMaterial) throw new MaterialNotFound();

    return supplierMaterial;
};

export const findSupplierMaterialsSnapshot = async ({
    tx,
    pairs
}) => {

    const db = getDb(tx);

    const materials = await db.supplierMaterial.findMany({
        where: {
            OR: pairs
        },
        include: SUPPLIER_MATERIAL_SNAPSHOT_INCLUDE
    });

    return materials;
}

export const createSupplierMaterial = async ({
    tx,
    supplierId,
    materialId,
    minStock,
    maxUnitCost,
    isActive
}) => {

    const db = getDb(tx);

    const data = {
        supplierId,
        materialId,
        ...(minStock !== undefined && { minStock }),
        maxUnitCost,
        ...(isActive !== undefined && { isActive })
    };

    // El alta no puede actualizar una oferta que ganó una carrera concurrente.
    return db.supplierMaterial.create({ data });
};

export const ensureSupplierMaterials = ({ tx, supplierId, materialIds }) => tx.supplierMaterial.createMany({
    // Un orden común evita esperas cruzadas entre compras que crean las mismas ofertas.
    data: [...new Set(materialIds)].sort().map(materialId => ({ supplierId, materialId })),
    skipDuplicates: true
});
