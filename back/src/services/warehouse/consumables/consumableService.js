import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { findAllSupplierMaterials } from '../materials/supplierMaterialService.js';
import { createMaterial, deleteMaterial, updateMaterial, updateMaterialStock } from '../materials/materialService.js';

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
