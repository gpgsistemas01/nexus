import { AppError } from '../../../errors/AppError.js';
import { findMaterialCatalog } from '../../../services/warehouse/materials/materialCatalogService.js';
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import {
    createMaterialDtoForEdit,
    createMaterialDtoForRegister,
    createMaterialDtoForStockUpdate
} from "../../../dtos/materialDTO.js";
import { successCodeMessages } from "../../../shared/constants/apiSuccessCodes.js";
import {
    findAllMaterials,
    createMaterial,
    updateMaterial,
    updateMaterialStock,
    deleteMaterial
} from "../../../services/warehouse/materials/materialService.js";
import { sanitizeEmptyStrings } from '../../../utils/formattersUtils.js';
import { getDataTableOrder, getDataTablePaging, getDataTableSearch, getInventoryBarcode } from "../../../utils/requestQueryUtils.js";
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { toInventoryStockView } from '../../../dtos/inventoryStockDTO.js';

export const getAllMaterials = async (req, res) => {

    const { skip, take } = getDataTablePaging(req.query);
    const canReadCodes = req.user.permissions.includes(PERMISSIONS.MATERIAL_CATALOGS_MANAGE);
    const barcodeQuery = getInventoryBarcode(req.query);
    if (barcodeQuery.barcode && !canReadCodes) {
        throw new AppError('No tienes permiso para consultar códigos de inventario.', 'FORBIDDEN', 403);
    }
    if (req.query.catalog === 'true') {
        return res.status(200).json(await findMaterialCatalog({
            skip, take, canReadCodes, search: getDataTableSearch(req.query), type: MATERIAL_TYPES.MATERIAL,
            ...(barcodeQuery.barcode && { ...barcodeQuery, supplierId: req.query.supplierId })
        }));
    }
    const search = getDataTableSearch(req.query);
    const supplierId = req.query.supplierId || null;
    const columns = ['name', 'base', 'height', null, 'minStock', null, null, null, null, null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns
    });

    const result = await findAllMaterials({
        skip,
        take,
        search,
        supplierId,
        orderBy,
        orderDir,
        ...barcodeQuery,
        canReadCodes,
        ...(req.query.onlyInStock === 'true' && { onlyInStock: true }),
        canReadCosts: req.user.permissions.includes(PERMISSIONS.INVENTORY_COSTS_READ),
        canRemoveOffers: req.user.permissions.includes(PERMISSIONS.MATERIALS_WRITE)
    });

    return res.status(200).json({ ...result, data: result.data.map(toInventoryStockView) });
}

export const registerMaterial = async (req, res) => {

    const materialDto = createMaterialDtoForRegister(req.body);
    const sanitizedMaterialDto = sanitizeEmptyStrings(materialDto);
    const material = await createMaterial({
        materialDto: sanitizedMaterialDto,
        userId: req.user.id
    });

    return res.status(200).json({
        material: toInventoryStockView(material),
        code: successCodeMessages.CREATED_MATERIAL
    });
}

export const editMaterial = async (req, res) => {

    const materialDto = createMaterialDtoForEdit(req.body);
    const sanitizedMaterialDto = sanitizeEmptyStrings(materialDto);

    const material = await updateMaterial(sanitizedMaterialDto, req.params.id, { type: MATERIAL_TYPES.MATERIAL });

    return res.status(200).json({
        material: toInventoryStockView(material),
        code: successCodeMessages.UPDATED_MATERIAL
    });
}

export const editMaterialStock = async (req, res) => {

    const materialDto = createMaterialDtoForStockUpdate(req.body);
    const sanitizedMaterialDto = sanitizeEmptyStrings(materialDto);

    const material = await updateMaterialStock({
        materialDto: sanitizedMaterialDto,
        userId: req.user.id,
        id: req.params.id
    });

    return res.status(200).json({
        material: toInventoryStockView(material),
        code: successCodeMessages.UPDATED_MATERIAL
    });
}

export const removeMaterial = async (req, res) => {

    const material = await deleteMaterial(req.params.id, { type: MATERIAL_TYPES.MATERIAL });

    return res.status(200).json({
        material,
        code: successCodeMessages.DELETED_MATERIAL
    });
}
