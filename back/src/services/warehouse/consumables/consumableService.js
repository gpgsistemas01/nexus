import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { findAllSupplierMaterials } from '../materials/supplierMaterialService.js';
import { createMaterial, deleteMaterial, updateMaterial, updateMaterialStock } from '../materials/materialService.js';

import { getDb } from '../../../repository/baseRepository.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { materialBarcodeMatch } from '../materials/materialBarcodeFilters.js';
import { inventorySkuLookupSelect } from '../materials/inventorySkuService.js';
import { activeConsumableOffers, summarizeConsumableOffers } from './consumableStockService.js';

export const findConsumableBalances = async ({
    cursor, skip, take, search, orderDir = 'asc', onlyInStock, barcode, barcodePrefix,
    canReadCodes, canReadCosts, includeInactive = false, includeCounts = true
}, tx) => {
    const db = getDb(tx);
    const availability = { ...activeConsumableOffers, ...(onlyInStock && { currentStock: { gt: 0 } }) };
    const totalWhere = {
        type: MATERIAL_TYPES.CONSUMABLE,
        supplierMaterials: { some: includeInactive && !onlyInStock ? {} : availability }
    };
    const match = barcode ? materialBarcodeMatch(barcode, { prefix: barcodePrefix, internalOnly: true }) : null;
    const legacyCodes = match?.offer.length
        ? { OR: match.offer }
        : null;
    const nameMatch = search ? { name: { contains: search, mode: 'insensitive' } } : null;
    const page = await findPage({
        model: db.material,
        totalWhere,
        includeCounts,
        query: {
            skip,
            take,
            ...(cursor && { cursor }),
            orderBy: [{ name: orderDir }, { id: 'asc' }],
            where: {
                ...totalWhere,
                ...((!match || !barcodePrefix) && nameMatch),
                ...(match && {
                    OR: [
                        ...match.article,
                        ...(legacyCodes ? [{ supplierMaterials: { some: legacyCodes } }] : []),
                        ...(barcodePrefix && nameMatch ? [nameMatch] : [])
                    ]
                })
            },
            select: {
                id: true, name: true, type: true, base: true, height: true, presentation: true, unitMeasure: true,
                version: true,
                ...(canReadCodes && inventorySkuLookupSelect(barcode, barcodePrefix)),
                ...(canReadCodes && legacyCodes && {
                    supplierMaterials: {
                        where: legacyCodes,
                        take: 1,
                        orderBy: { id: 'asc' },
                        select: inventorySkuLookupSelect(barcode, barcodePrefix)
                    }
                })
            }
        }
    });
    const summary = await summarizeConsumableOffers({
        db, materialIds: page.data.map(row => row.id), includeStock: true, includeCost: canReadCosts
    });
    const stockById = new Map(summary.map(stock => [stock.materialId, stock]));

    return {
        ...page,
        data: page.data.map(({ internalSku, skuOverrides, supplierMaterials, ...material }) => {
            const stock = stockById.get(material.id);
            return {
                id: material.id, material, version: material.version,
                isActive: Boolean(stock),
                minStock: stock?._sum.minStock ?? 0,
                currentStock: stock?._sum.currentStock ?? 0,
                convertedQuantity: stock?._sum.convertedQuantity ?? 0,
                ...(canReadCosts && { maxUnitCost: stock?._max.maxUnitCost ?? null }),
                ...(canReadCodes && { internalSku, skuOverrides, supplierMaterials })
            };
        })
    };
};

export const findAllConsumables = async ({
    skip = 0,
    take = 10,
    search = '',
    barcode,
    barcodePrefix,
    canReadCodes = false,
    supplierId = null,
    orderBy = 'name',
    orderDir = 'asc',
    onlyInStock = false,
    canReadCosts = false,
    canRemoveOffers = false
}) => findAllSupplierMaterials({
    skip,
    take,
    search,
    ...(barcode && { barcode, barcodePrefix }),
    canReadCodes,
    supplierId,
    type: MATERIAL_TYPES.CONSUMABLE,
    orderBy,
    orderDir,
    onlyInStock,
    canReadCosts,
    canRemoveOffers
});

export const createConsumable = ({ consumableDto, userId = null }) => createMaterial({
    materialDto: consumableDto,
    userId,
    type: MATERIAL_TYPES.CONSUMABLE
});

export const updateConsumable = (consumableDto, id) => updateMaterial(consumableDto, id, {
    type: MATERIAL_TYPES.CONSUMABLE
});

export const updateConsumableStock = ({ consumableDto, userId, id }) => updateMaterialStock({
    materialDto: consumableDto,
    userId,
    id,
    type: MATERIAL_TYPES.CONSUMABLE
});

export const deleteConsumable = id => deleteMaterial(id, {
    type: MATERIAL_TYPES.CONSUMABLE
});
