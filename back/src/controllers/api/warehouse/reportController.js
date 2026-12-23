import {
    buildInventoryReportData,
    buildIssueReportData,
    buildGoodsReceiptReportData,
    buildWasteReportData,
    buildSupplierReportData
} from '../../../utils/reports/warehouseReportExcel.js';
import {
    findSupplierReportRows,
    findConsumableSummaryReportRows,
    findWarehouseReportRows,
    findWasteIssueReportRows,
    findWasteReportRows,
    readInventorySnapshot
} from '../../../services/warehouse/reportService.js';
import { getDataTableOrder, getDataTableSearch, getDocumentItemId, isMonthlyReportQuery } from "../../../utils/requestQueryUtils.js";
import { getReportMonthDateRange } from '../../../utils/formattersUtils.js';
import { sendExcelReport, buildMonthlyReportSheets } from "../../../utils/reportExcelUtils.js";
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { hasPermission, PERMISSIONS } from '../../../shared/constants/permissions.js';

const SHEET_NAME = 'Inventario';
const FILENAME = 'reporte_inventario_materiales';
const GOODS_ISSUE_SHEET_NAME = 'Salidas';
const WASTE_ISSUE_SHEET_NAME = 'Salidas de merma';
const WASTE_ISSUE_FILENAME = 'reporte_salidas_merma';
const GOODS_RECEIPT_SHEET_NAME = 'Compras';
const GOODS_RECEIPT_FILENAME = 'reporte_compras';
const SUPPLIER_SHEET_NAME = 'Proveedores';
const SUPPLIER_FILENAME = 'reporte_proveedores';
const WASTE_SHEET_NAME = 'Mermas';
const WASTE_FILENAME = 'reporte_mermas';
const ISSUE_REPORT_COLUMNS = ['referenceNumber', 'requestDate', 'departmentName', 'projectNumber', 'clientName', null, null];

const sendInventoryReport = ({ res, query, findRows, buildData, sheetName, filename }) => {
    res.set('Cache-Control', 'private, no-store');
    return sendExcelReport({
        res, sheetName, filename,
        prepareData: write => readInventorySnapshot((tx, capturedAt) => write(buildData(findRows(query, tx)), {
            created: capturedAt.toISOString(),
            title: `Existencias actuales — ${sheetName}`
        }))
    });
};
const buildIssueReportQuery = (req) => {
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns: ISSUE_REPORT_COLUMNS,
        defaultDirection: 'desc'
    });
    const monthlyReport = isMonthlyReportQuery(req.query);
    const monthDateRange = monthlyReport ? getReportMonthDateRange(req.query.reportMonth) : {};

    return {
        search: monthlyReport ? '' : getDataTableSearch(req.query),
        startDate: monthlyReport ? monthDateRange.startDate : req.query.startDate || '',
        endDate: monthlyReport ? monthDateRange.endDate : req.query.endDate || '',
        fulfillmentStatusId: monthlyReport ? '' : req.query.fulfillmentStatusId || '',
        observationsSearch: monthlyReport ? '' : req.query.observationsSearch || '',
        clientId: monthlyReport ? '' : req.query.clientId || '',
        departmentId: monthlyReport ? '' : req.query.departmentId || '',
        personId: monthlyReport ? '' : req.query.personId || '',
        itemId: monthlyReport ? '' : getDocumentItemId(req.query),
        accesses: req.user?.accesses || [],
        includeCosts: hasPermission(req.user, PERMISSIONS.INVENTORY_COSTS_READ),
        orderBy,
        orderDir
    };
};

export const exportWarehouseReportExcel = async (req, res) => {

    const columns = ['name', 'base', 'height', null, 'minStock', null, null, null, null, null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns
    });
    const type = Object.values(MATERIAL_TYPES).includes(req.query.type) ? req.query.type : null;
    const isSummary = type === MATERIAL_TYPES.CONSUMABLE && req.query.context === 'summary';
    const includeCosts = hasPermission(req.user, PERMISSIONS.INVENTORY_COSTS_READ);
    const query = {
        search: getDataTableSearch(req.query),
        inventoryScope: req.query.inventoryScope,
        type,
        orderBy,
        orderDir,
        ...(isSummary && { includeCosts })
    };

    return sendInventoryReport({
        res, query,
        findRows: isSummary ? findConsumableSummaryReportRows : findWarehouseReportRows,
        buildData: isSummary
            ? rows => buildInventoryReportData(rows, { isSummary, includeCosts })
            : buildInventoryReportData,
        sheetName: SHEET_NAME,
        filename: type === MATERIAL_TYPES.CONSUMABLE ? 'reporte_inventario_consumibles' : FILENAME
    });
};

export const buildGoodsIssueReportHandler = ({ findGoodsIssueReportRows, filename }) => async (req, res) => {
    const query = buildIssueReportQuery(req);
    const rows = await findGoodsIssueReportRows(query);

    return sendExcelReport({
        res,
        sheets: signal => buildMonthlyReportSheets(rows, {
            signal, sheetName: GOODS_ISSUE_SHEET_NAME,
            buildData: monthRows => buildIssueReportData(monthRows, { includeCosts: query.includeCosts })
        }),
        sheetName: GOODS_ISSUE_SHEET_NAME,
        reportMonth: isMonthlyReportQuery(req.query) ? req.query.reportMonth : undefined,
        filename
    });
};

export const exportWasteIssueReportExcel = async (req, res) => {
    const query = buildIssueReportQuery(req);
    const rows = await findWasteIssueReportRows(query);

    return sendExcelReport({
        res,
        sheets: signal => buildMonthlyReportSheets(rows, {
            signal, sheetName: WASTE_ISSUE_SHEET_NAME,
            buildData: monthRows => buildIssueReportData(monthRows, {
                baseHeader: 'Base de merma', heightHeader: 'Altura de merma', includeCosts: query.includeCosts
            })
        }),
        sheetName: WASTE_ISSUE_SHEET_NAME,
        reportMonth: isMonthlyReportQuery(req.query) ? req.query.reportMonth : undefined,
        filename: WASTE_ISSUE_FILENAME
    });
};

export const exportGoodsReceiptReportExcel = async ({ req, res, materialType, findGoodsReceiptReportRows }) => {

    const columns = ['referenceNumber', 'receptionDate', 'supplierName', 'invoice', null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns,
        defaultDirection: 'desc'
    });

    const monthlyReport = isMonthlyReportQuery(req.query);
    const monthDateRange = monthlyReport ? getReportMonthDateRange(req.query.reportMonth) : {};
    const isConsumableReport = materialType === MATERIAL_TYPES.CONSUMABLE;

    const rows = await findGoodsReceiptReportRows({
        search: monthlyReport ? '' : getDataTableSearch(req.query),
        startDate: monthlyReport ? monthDateRange.startDate : req.query.startDate || '',
        endDate: monthlyReport ? monthDateRange.endDate : req.query.endDate || '',
        supplierId: monthlyReport ? '' : req.query.supplierId || '',
        personId: monthlyReport ? '' : req.query.personId || '',
        itemId: monthlyReport ? '' : getDocumentItemId(req.query),
        orderBy,
        orderDir
    });

    return sendExcelReport({
        res,
        sheets: signal => buildMonthlyReportSheets(rows, { signal, sheetName: `${ GOODS_RECEIPT_SHEET_NAME } ${ isConsumableReport ? 'consumibles' : 'materiales' }`, buildData: monthRows => buildGoodsReceiptReportData(monthRows, { isConsumableReport, monthlyReport: true }) }),
        sheetName: `${ GOODS_RECEIPT_SHEET_NAME } ${ isConsumableReport ? 'consumibles' : 'materiales' }`,
        reportMonth: monthlyReport ? req.query.reportMonth : undefined,
        filename: `${ GOODS_RECEIPT_FILENAME }_${ isConsumableReport ? 'consumibles' : 'materiales' }`
    });
};

export const exportWasteReportExcel = async (req, res) => {

    const columns = ['name', 'base', 'height', null, null, null, null, null, null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns
    });
    const query = {
        search: getDataTableSearch(req.query),
        supplierId: req.query.supplierId || null,
        inventoryScope: req.query.inventoryScope,
        orderBy,
        orderDir
    };

    return sendInventoryReport({
        res, query, findRows: findWasteReportRows, buildData: buildWasteReportData,
        sheetName: WASTE_SHEET_NAME,
        filename: WASTE_FILENAME
    });
};

export const exportSupplierReportExcel = async (req, res) => {

    const columns = ['tradeName', 'legalName', null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns
    });
    const rows = await findSupplierReportRows({
        search: getDataTableSearch(req.query),
        orderBy,
        orderDir
    });

    return sendExcelReport({
        res,
        data: buildSupplierReportData(rows),
        sheetName: SUPPLIER_SHEET_NAME,
        filename: SUPPLIER_FILENAME
    });
};
