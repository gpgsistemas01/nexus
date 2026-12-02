import { normalizeDecimal } from '../utils/numberUtils.js';

// Las conversiones de documento se guardan con seis decimales.
const convertedCents = value => Math.round(Math.round(Number(value) * 1e6) / 1e4);
export const roundConvertedQuantity = value => convertedCents(value) / 100;
export const convertedQuantityDifference = (converted, project) =>
    (convertedCents(converted) - convertedCents(project)) / 100;

export const recordedConvertedQuantityDifference = (converted, project, recorded) => {
    if (project == null || project === '' || recorded == null) return null;

    const legacyDifference = normalizeDecimal(Number(converted) - Number(project));
    return Number(recorded) === legacyDifference
        ? convertedQuantityDifference(converted, project)
        : Number(recorded);
};

const hasDimensions = ({ base, height }) =>
    Number(base) > 0 && Number(height) > 0;

/** @param {{ quantity?: number | string | null, currentStock?: number | string | null, base?: number | string | null, height?: number | string | null, fallbackToQuantity?: boolean }} values */
export const calculateConvertedQuantity = ({
    quantity = null,
    currentStock = null,
    base = null,
    height = null,
    fallbackToQuantity = true
}) => {
    const stock = Number(currentStock ?? quantity) || 0;

    if (!hasDimensions({ base, height })) {
        return fallbackToQuantity ? normalizeDecimal(stock) : 0;
    }

    return normalizeDecimal(stock * Number(base) * Number(height));
};
