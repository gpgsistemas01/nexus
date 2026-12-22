// Las claves reservadas para Nexus se resuelven por su nivel de identidad.
export const materialBarcodeMatch = barcode => {
    if (barcode.startsWith('NX-ART-')) return { article: { internalSku: barcode } };
    if (barcode.startsWith('NX-INV-')) return { offer: { internalSku: barcode } };

    return { article: { sku: barcode }, offer: { sku: barcode } };
};
