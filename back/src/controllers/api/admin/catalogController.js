import { successCodeMessages } from '../../../shared/constants/apiSuccessCodes.js';
import {
    createCatalogEntry,
    findAllCatalogEntries,
    updateCatalogEntry
} from '../../../services/admin/catalogService.js';
import { deleteMaterialCatalogEntry, findMaterialBarcodeDirectory } from '../../../services/warehouse/materials/materialCatalogService.js';
import { getDataTablePaging, getDataTableSearch } from '../../../utils/requestQueryUtils.js';

export const getMaterialBarcodeDirectory = async (req, res) => {
    const { scope, type, search, supplier, sku, articleId } = req.query;
    return res.json(await findMaterialBarcodeDirectory({ scope, type, search, supplier, sku, articleId }));
};

export const getAllCatalogEntries = async (req, res, next) => {
    try {
        const { skip, take } = getDataTablePaging(req.query);
        const search = getDataTableSearch(req.query);
        const { type, presentationId, unitMeasureId } = req.query;
        const result = await findAllCatalogEntries(req.params.catalog, {
            skip, take, search, filters: { type, presentationId, unitMeasureId }
        });
        return res.status(200).json(result);
    } catch (error) {
        return next(error);
    }
};

export const registerCatalogEntry = async (req, res, next) => {
    try {
        const data = await createCatalogEntry(req.params.catalog, req.body);
        return res.status(201).json({
            data,
            code: successCodeMessages.CREATED_CATALOG_ENTRY
        });
    } catch (error) {
        return next(error);
    }
};

export const editCatalogEntry = async (req, res, next) => {
    try {
        const data = await updateCatalogEntry(req.params.catalog, req.params.id, req.body);
        return res.status(200).json({
            data,
            code: successCodeMessages.UPDATED_CATALOG_ENTRY
        });
    } catch (error) {
        return next(error);
    }
};

export const removeMaterialCatalogEntry = async (req, res, next) => {
    try {
        const data = await deleteMaterialCatalogEntry(req.params.id);
        return res.status(200).json({ data, code: successCodeMessages.DELETED_CATALOG_ENTRY });
    } catch (error) {
        return next(error);
    }
};
