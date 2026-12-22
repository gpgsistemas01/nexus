export const barcodeTextMatch = (code, prefix) => prefix
    ? { startsWith: code.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' }
    : code;

// Las claves reservadas para Nexus se resuelven por su nivel de identidad.
export const materialBarcodeMatch = (code, { prefix = false, internalOnly = false } = {}) => {
    const match = barcodeTextMatch(code, prefix);
    const upperCode = code.toUpperCase();
    const articleCode = upperCode.startsWith('NX-ART-');
    const offerCode = upperCode.startsWith('NX-INV-');
    const usesExternal = !internalOnly && !articleCode && !offerCode;
    const useInternal = internalOnly || prefix || articleCode || offerCode;

    return {
        article: [
            ...(useInternal && !offerCode ? [{ internalSku: match }, { skuOverrides: { some: { code: match } } }] : []),
            ...(usesExternal ? [{ sku: match }] : [])
        ],
        offer: [
            ...(useInternal && !articleCode ? [{ internalSku: match }, { skuOverrides: { some: { code: match } } }] : []),
            ...(usesExternal ? [{ sku: match }] : [])
        ],
        usesExternal
    };
};
