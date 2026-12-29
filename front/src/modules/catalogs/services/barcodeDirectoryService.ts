import { ResponseContractError } from '../../../shared/clientError.js';
import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { isRecord } from '../../../shared/utils/isRecord.js';

const invalidDirectory = () =>
    new ResponseContractError('El servidor devolvió un directorio de códigos incompleto.');

const isInventorySku = (value: unknown, isArticle: boolean): value is string =>
    typeof value === 'string' &&
    (isArticle ? /^NX-ART-[A-Z0-9]+(?:-[A-Z0-9]+)*$/ : /^NX-INV-[A-Z0-9]+(?:-[A-Z0-9]+)*$/).test(
        value,
    );

const readMeasure = (value: unknown) => {
    if (value === null) return null;

    if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value)) throw invalidDirectory();

    return value;
};

export const requestBarcodeDirectory = async (params: string, signal: AbortSignal) => {
    const result = await apiClient.request<unknown>(
        `${API_PATHS.catalogs}/materials/barcode-directory?${params}`,
        { signal },
    );
    if (!isRecord(result) || !Array.isArray(result.data)) throw invalidDirectory();

    return result.data.map((row: unknown) => {
        if (
            !isRecord(row) ||
            typeof row.id !== 'string' ||
            typeof row.generatedSku !== 'string' ||
            !isInventorySku(row.sku, row.supplier === null) ||
            typeof row.name !== 'string' ||
            typeof row.presentation !== 'string' ||
            typeof row.unitSymbol !== 'string' ||
            (row.supplier !== null && typeof row.supplier !== 'string') ||
            (row.type !== 'MATERIAL' && row.type !== 'CONSUMABLE')
        )
            throw invalidDirectory();

        return {
            id: row.id,
            generatedSku: row.generatedSku,
            sku: row.sku,
            name: row.name,
            type: row.type,
            presentation: row.presentation,
            supplier: row.supplier,
            unitSymbol: row.unitSymbol,
            base: readMeasure(row.base),
            height: readMeasure(row.height),
        };
    });
};

export const saveInventorySku = async (
    id: string,
    data: { scope: 'articles' | 'offers'; expectedSku: string; suffix: string },
) => {
    const result = await apiClient.request<unknown>(
        `${API_PATHS.catalogs}/materials/barcode-directory/${encodeURIComponent(id)}`,
        { method: 'PATCH', data },
    );
    if (!isRecord(result) || !isInventorySku(result.sku, data.scope === 'articles'))
        throw new ResponseContractError('No se pudo confirmar el SKU. Consulta el código vigente.');

    return result.sku;
};
