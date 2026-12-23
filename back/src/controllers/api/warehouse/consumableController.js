import { AppError } from '../../../errors/AppError.js';
import { findMaterialCatalog } from '../../../services/warehouse/materials/materialCatalogService.js';
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { toInventoryStockView } from '../../../dtos/inventoryStockDTO.js';
import {
    createConsumable,
    deleteConsumable,
    findAllConsumables,
    findConsumableBalances,
    updateConsumable,
    updateConsumableStock
} from '../../../services/warehouse/consumables/consumableService.js';
import {
    createMaterialDtoForEdit,
    createMaterialDtoForRegister,
    createMaterialDtoForStockUpdate
} from '../../../dtos/materialDTO.js';
import { sanitizeEmptyStrings } from '../../../utils/formattersUtils.js';
import { successCodeMessages } from '../../../shared/constants/apiSuccessCodes.js';
import { getDataTableOrder, getDataTablePaging, getDataTableSearch, getInventoryBarcode } from '../../../utils/requestQueryUtils.js';

export const getAllConsumables = async (req, res) => {
    const { skip, take } = getDataTablePaging(req.query);
    const canReadCodes = req.user.permissions.includes(PERMISSIONS.MATERIAL_CATALOGS_MANAGE);
    const barcodeQuery = getInventoryBarcode(req.query);
    if (barcodeQuery.barcode && !canReadCodes) {
        throw new AppError('No tienes permiso para consultar códigos de inventario.', 'FORBIDDEN', 403);
    }
    if (req.query.catalog === 'true') {
        return res.status(200).json(await findMaterialCatalog({
            skip, take, canReadCodes, search: getDataTableSearch(req.query), type: MATERIAL_TYPES.CONSUMABLE,
            ...(barcodeQuery.barcode && { ...barcodeQuery, supplierId: req.query.supplierId })
        }));
    }
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns: ['name', null, null, null, null, null, null]
    });
    const options = {
        skip, take, orderDir, canReadCodes, ...barcodeQuery,
        search: getDataTableSearch(req.query),
        onlyInStock: req.query.onlyInStock === 'true',
        canReadCosts: req.user.permissions.includes(PERMISSIONS.INVENTORY_COSTS_READ)
    };
    if (req.query.context === 'issues' || req.query.context === 'summary') {
        const summary = await findConsumableBalances({
            ...options, includeInactive: req.query.context === 'summary'
        });
        return res.status(200).json(summary);
    }
    const result = await findAllConsumables({
        ...options,
        supplierId: req.query.supplierId || null,
        orderBy,
        canRemoveOffers: req.user.permissions.includes(PERMISSIONS.MATERIALS_WRITE)
    });

    return res.status(200).json({ ...result, data: result.data.map(toInventoryStockView) });
};

export const registerConsumable = async (req, res) => {
    const consumableDto = sanitizeEmptyStrings(createMaterialDtoForRegister(req.body));
    const material = await createConsumable({ consumableDto, userId: req.user.id });

    return res.status(200).json({ material: toInventoryStockView(material), code: successCodeMessages.CREATED_MATERIAL });
};

export const editConsumable = async (req, res) => {
    const consumableDto = sanitizeEmptyStrings(createMaterialDtoForEdit(req.body));
    const material = await updateConsumable(consumableDto, req.params.id);

    return res.status(200).json({ material: toInventoryStockView(material), code: successCodeMessages.UPDATED_MATERIAL });
};

export const editConsumableStock = async (req, res) => {
    const consumableDto = sanitizeEmptyStrings(createMaterialDtoForStockUpdate(req.body));
    const material = await updateConsumableStock({
        consumableDto,
        userId: req.user.id,
        id: req.params.id
    });

    return res.status(200).json({ material: toInventoryStockView(material), code: successCodeMessages.UPDATED_MATERIAL });
};

export const removeConsumable = async (req, res) => {
    const material = await deleteConsumable(req.params.id);

    return res.status(200).json({ material, code: successCodeMessages.DELETED_MATERIAL });
};
