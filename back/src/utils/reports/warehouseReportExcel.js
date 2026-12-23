import { createFormulaCell } from '../reportExcelUtils.js';
import { spreadsheetColumn } from '../spreadsheetUtils.js';
import { INVENTORY_SPREADSHEET_COLUMNS } from '../../constants/inventorySpreadsheet.js';
import { VAT_RATE, VAT_MULTIPLIER } from '../../shared/inventory/goodsReceiptCalculations.js';
import { createWasteReportSummary } from '../../services/warehouse/wastes/wasteReportSummary.js';
import { createMonthlyGoodsReceiptSummary } from '../../services/warehouse/goodsReceipts/goodsReceiptReportSummary.js';
import { floorCost } from '../../shared/utils/numberUtils.js';
import { convertedQuantityDifference } from '../../shared/inventory/stockQuantity.js';

const createColumnTotalFormula = (column, firstRow, rowCount, value) => createFormulaCell(
    rowCount ? `SUM(${ column }${ firstRow }:${ column }${ firstRow + rowCount - 1 })` : '0',
    value
);
// Conserva el importe registrado si la fórmula parte de una cantidad visible redondeada.
const createPurchaseCostCell = (expression, recorded, calculated = recorded) =>
    recorded === calculated ? createFormulaCell(`ROUNDDOWN(${expression},6)`, recorded) : recorded;

const ISSUE_REPORT_HEADERS = [
    'Folio',
    'Fecha de solicitud',
    'Área',
    'Solicitante',
    'Cliente',
    'Proyecto',
    'Estado de surtido',
    'Material',
    'Proveedor',
    'Base',
    'Altura',
    'Cantidad solicitada',
    'Cantidad surtida',
    'Presentación',
    'Cantidad convertida',
    'Unidad de conversión',
    'Cantidad de proyecto',
    'Diferencia',
    'Estado del detalle',
    'Regularización histórica',
    'Motivo de regularización',
    'Fecha de registro histórico',
    'Verificación histórica'
];

export const buildIssueReportData = async function* (rows, {
    baseHeader = 'Base',
    heightHeader = 'Altura',
    includeCosts = false
} = {}) {
    let index = 0;
    const costColumn = spreadsheetColumn(ISSUE_REPORT_HEADERS.length + 1);
    yield [
        ...ISSUE_REPORT_HEADERS.map(header => ({ Base: baseHeader, Altura: heightHeader })[header] || header),
        ...(includeCosts ? ['Costo unitario de conversión', 'Costo de proyecto'] : [])
    ];
    for await (const row of rows) {
        const excelRow = index++ + 2;
        const projectCost = includeCosts && row.projectCost != null
            ? row.projectUnitCost == null
                ? createFormulaCell(`ROUNDDOWN(Q${ excelRow }*${ costColumn }${ excelRow },2)`, row.projectCost)
                : row.projectCost
            : null;
        yield [
            row.referenceNumber,
            row.requestDate,
            row.departmentName,
            row.requesterName,
            row.clientName,
            row.projectNumber,
            row.fulfillmentStatusName,
            row.materialName,
            row.supplierName,
            row.materialBase,
            row.materialHeight,
            row.requestedQuantity,
            row.suppliedQuantity,
            row.presentationName,
            row.convertedQuantity,
            row.convertedUnitMeasureName,
            row.projectConvertedQuantity,
            row.convertedQuantityDifference == null ? ''
                : row.convertedQuantityDifference === convertedQuantityDifference(row.convertedQuantity, row.projectConvertedQuantity)
                    ? createFormulaCell(`ROUND(ROUND(O${ excelRow },2)-ROUND(Q${ excelRow },2),2)`, row.convertedQuantityDifference)
                    : row.convertedQuantityDifference,
            row.detailFulfillmentStatusName,
            row.historicalDeliveryReference ?? '',
            row.historicalDeliveryReason ?? '',
            row.historicalDeliveryRegisteredAt ?? '',
            row.historicalDeliveryNote ?? '',
            ...(includeCosts ? [row.maxUnitCost, projectCost] : [])
        ];
    }
};

export const buildInventoryReportData = async function* (rows, { isSummary = false, includeCosts = true } = {}) {
    const columns = INVENTORY_SPREADSHEET_COLUMNS.filter(([, key]) =>
        (!isSummary || key !== 'supplier') && (includeCosts || key !== 'maxUnitCost'));
    const summaryHeaders = { name: 'Consumible', currentStock: 'Stock total', minStock: 'Stock mínimo total', maxUnitCost: 'Costo máximo unitario' };
    yield columns.map(([header, key]) => isSummary ? summaryHeaders[key] ?? header : header);
    for await (const row of rows) yield columns.map(([, key]) => row[key]);
};

export const buildGoodsReceiptReportData = async function* (rows, { isConsumableReport = false, monthlyReport = false } = {}) {
    const inventoryLabel = isConsumableReport ? 'Consumible' : 'Material';
    const summary = createMonthlyGoodsReceiptSummary();
    let index = 0;
    yield [
        'Folio',
        'Fecha de recepción',
        'Recibió',
        'Proveedor',
        'N° Factura',
        inventoryLabel,
        'Base',
        'Altura',
        'Cantidad de compra',
        'Presentación',
        'Cantidad convertida',
        'Unidad de conversión',
        'Costo unitario',
        'Costo por presentación',
        'Monto s/ IVA',
        'Monto c/ IVA',
        'Alcance del costo'
    ];
    for await (const row of rows) {
        summary.add(row);
        const excelRow = index++ + 2;
        const usesQuantity = row.costIsTotal && !row.costTotalByArea;
        const unitQuantity = usesQuantity ? row.quantity : row.convertedQuantity;
        const unitFormula = usesQuantity ? `N${excelRow}/I${excelRow}` : `O${excelRow}/K${excelRow}`;
        const visibleUnitCost = unitQuantity ? floorCost([row.netPurchaseAmount], 6, unitQuantity) : 0;
        yield [
            row.referenceNumber,
            row.receptionDate,
            row.receivedByName,
            row.supplierName,
            row.invoice,
            row.materialName,
            row.materialBase,
            row.materialHeight,
            row.quantity,
            row.presentationName,
            row.convertedQuantity,
            row.unitMeasureName,
            createPurchaseCostCell(`IFERROR(${unitFormula},0)`, row.conversionUnitCost, visibleUnitCost),
            row.costPerUnitType,
            row.costIsTotal
                ? row.netPurchaseAmount
                : createPurchaseCostCell(`I${excelRow}*N${excelRow}`, row.netPurchaseAmount,
                    floorCost([row.quantity, row.costPerUnitType])),
            createPurchaseCostCell(`O${excelRow}*${VAT_MULTIPLIER}`, row.grossPurchaseAmount,
                floorCost([row.netPurchaseAmount, VAT_MULTIPLIER])),
            row.costIsTotal ? 'Total del detalle' : 'Por presentación'
        ];
    }

    const { supplierRows, materialRows, supplierTotals, materialTotals } = summary.finish();
    const summaryScope = monthlyReport ? 'mensual' : 'del reporte';
    const supplierFirstRow = index + 5;
    const supplierTotalRow = supplierFirstRow + supplierRows.length;
    const materialFirstRow = supplierTotalRow + 4;

    yield* [
        [],
        [`Resumen ${ summaryScope } por proveedor`],
        ['Proveedor', 'Subtotal s/ IVA', 'IVA', 'Total c/ IVA', `% del subtotal ${ summaryScope }`],
        ...supplierRows.map((row, index) => {
            const excelRow = supplierFirstRow + index;

            return [
                row.supplierName,
                row.netPurchaseAmount,
                createPurchaseCostCell(`B${ excelRow }*${ VAT_RATE }`, row.vatAmount),
                createFormulaCell(`B${ excelRow }+C${ excelRow }`, row.grossPurchaseAmount),
                createFormulaCell(`IFERROR(B${ excelRow }/B${ supplierTotalRow }*100,0)`, row.monthlyPercentage)
            ];
        }),
        [
            'Total',
            supplierTotals.netPurchaseAmount,
            createColumnTotalFormula('C', supplierFirstRow, supplierRows.length, supplierTotals.vatAmount),
            createColumnTotalFormula('D', supplierFirstRow, supplierRows.length, supplierTotals.grossPurchaseAmount),
            createColumnTotalFormula('E', supplierFirstRow, supplierRows.length, supplierTotals.monthlyPercentage)
        ],
        [],
        [`Resumen ${ summaryScope } por ${ isConsumableReport ? 'consumible' : 'material' }`],
        [inventoryLabel, 'Cantidad convertida', 'Costo unitario', 'Costo total s/ IVA', `Cantidad total de ${ isConsumableReport ? 'consumible' : 'material' }`],
        ...materialRows.map((row, index) => {
            const excelRow = materialFirstRow + index;

            return [
                row.materialName,
                row.squareMeters,
                createPurchaseCostCell(`IFERROR(D${ excelRow }/B${ excelRow },0)`, row.costPerSquareMeter),
                row.netPurchaseAmount,
                row.quantity
            ];
        }),
        [
            'Total',
            materialTotals.squareMeters,
            createColumnTotalFormula('C', materialFirstRow, materialRows.length, materialTotals.costPerSquareMeter),
            materialTotals.netPurchaseAmount,
            materialTotals.quantity
        ]
    ];
};

export const buildWasteReportData = async function* (rows) {
    const summary = createWasteReportSummary();
    for await (const row of rows) summary.add(row);
    const { rows: summaryRows, totals } = summary.finish();

    yield [
        'Proveedor',
        'Material',
        'Ancho',
        'Largo',
        'Total de mermas',
        'Total m²',
        'Peso neto total de rollos (kg)'
    ];

    for (const row of summaryRows) yield [
        row.supplier,
        row.name,
        row.width,
        row.length,
        row.wasteQuantity,
        row.squareMeters,
        row.weightStatus === 'unknown' ? 'Sin peso capturado' : row.totalWeightKg
    ];

    yield [
        'Total',
        '',
        '',
        '',
        createColumnTotalFormula('E', 2, summaryRows.length, totals.wasteQuantity),
        createColumnTotalFormula('F', 2, summaryRows.length, totals.squareMeters),
        totals.weightStatus === 'unknown' ? 'Sin peso capturado' : totals.weightStatus === 'complete'
            ? createColumnTotalFormula('G', 2, summaryRows.length, totals.totalWeightKg)
            : null
    ];
};

export const buildSupplierReportData = async function* (rows) {
    yield ['Nombre comercial', 'Razón social', 'Estatus'];
    for await (const row of rows) yield [row.tradeName, row.legalName, row.isActive ? 'Activo' : 'Inactivo'];
};
