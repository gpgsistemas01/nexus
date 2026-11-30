export const toInventoryStockView = ({ convertedQuantityRounded, ...stock }) => ({
    ...stock,
    ...(convertedQuantityRounded != null && { convertedQuantity: convertedQuantityRounded })
});
