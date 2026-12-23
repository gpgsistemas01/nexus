import { Prisma } from '../../../generated/prisma/client.ts';
import { getMaterialDetailSpecification } from './materials/materialDocumentSnapshot.js';
import { formatDateLongWithTime, toNumber, getReportMonthKey } from '../../utils/formattersUtils.js';
import { findConsumableBalances } from './consumables/consumableService.js';
import { findAllGoodsIssues } from "./goodsIssues/goodsIssueService.js";
import { findAllWasteIssues } from "./wasteIssues/wasteIssueService.js";
import { findAllSuppliers } from "./supplierService.js";
import { FULFILLMENT_STATUS_NAMES } from "../../shared/constants/fulfillmentStatuses.js";
import { getDb } from "../../repository/baseRepository.js";
import { findBatches } from '../../repository/paginationRepository.js';
import { QUERY_BATCH_SIZES } from '../../constants/pagination.js';
import { recordedConvertedQuantityDifference, roundConvertedQuantity } from '../../shared/inventory/stockQuantity.js';

const INVENTORY_REPORT_MATERIAL_SELECT = {
    maxUnitCost: true,
    currentStock: true,
    minStock: true,
    convertedQuantityRounded: true,
    material: {
        select: {
            name: true,
            base: true,
            height: true,
            presentation: { select: { name: true } },
            unitMeasure: { select: { name: true } }
        }
    },
    supplier: { select: { tradeName: true } }
};

const WASTE_REPORT_SELECT = {
    sourceMaterial: { select: { base: true, height: true } },
    id: true,
    base: true,
    height: true,
    currentStock: true,
    convertedQuantityRounded: true,
    maxUnitCost: true,
    name: true,
    weightKg: true,
    supplierId: true,
    supplier: { select: { tradeName: true } },
    presentation: { select: { name: true } },
    unitMeasure: { select: { name: true } }
};

const mapMaterialRows = (materials = []) => materials.map((item) => ({
    supplier: item.supplier?.tradeName,
    name: item.material.name,
    base: toNumber(item.material.base),
    height: toNumber(item.material.height),
    currentStock: toNumber(item.currentStock),
    minStock: toNumber(item.minStock),
    presentation: item.material.presentation?.name,
    convertedQuantity: toNumber(item.convertedQuantityRounded),
    unitMeasure: item.material.unitMeasure?.name,
    maxUnitCost: toNumber(item.maxUnitCost)
}));

const mapWasteRows = (wastes = []) => wastes.map((item) => ({
    id: item.id,
    materialId: item.materialId,
    sourceMaterial: item.sourceMaterial,
    supplierId: item.supplierId,
    supplier: item.supplier?.tradeName,
    name: item.name,
    base: toNumber(item.base),
    height: toNumber(item.height),
    currentStock: toNumber(item.currentStock),
    weightKg: item.weightKg == null ? null : toNumber(item.weightKg),
    presentation: item.presentation?.name,
    convertedQuantity: toNumber(item.convertedQuantityRounded),
    unitMeasure: item.unitMeasure?.name,
    maxUnitCost: toNumber(item.maxUnitCost)
}));

const mapIssueCosts = (projectQuantity, maxUnitCost, projectUnitCost = maxUnitCost) => ({
    maxUnitCost: toNumber(maxUnitCost),
    ...(toNumber(projectUnitCost) !== toNumber(maxUnitCost) && { projectUnitCost: toNumber(projectUnitCost) }),
    projectCost: projectQuantity == null || projectUnitCost == null
        ? null
        : new Prisma.Decimal(projectQuantity)
            .times(projectUnitCost)
            .toDecimalPlaces(2, Prisma.Decimal.ROUND_FLOOR)
            .toNumber()
});

const mapIssueDetailRow = ({ issue, detail, material, requestDate, includeCosts }) => {
    const projectQuantity = detail.projectConvertedQuantity == null ? null : roundConvertedQuantity(detail.projectConvertedQuantity);
    return {
        referenceNumber: issue.referenceNumber,
        requestDate,
        reportMonth: getReportMonthKey(issue.requestDate),
        departmentName: issue.departmentName,
        requesterName: issue.externalIssueProviderName ?? issue.requesterName,
        clientName: issue.clientName,
        projectNumber: issue.projectNumber,
        fulfillmentStatusName: issue.fulfillmentStatus?.name,
        materialName: detail.materialName,
        supplierName: detail.supplierName,
        materialBase: toNumber(material?.base),
        materialHeight: toNumber(detail.rollGroup == null ? material?.height : detail.quantity),
        requestedQuantity: toNumber(detail.quantity),
        suppliedQuantity: toNumber(detail.suppliedQuantity),
        presentationName: detail.rollGroup == null ? material?.presentation?.name : 'METRO LINEAL (TIRA)',
        convertedQuantity: toNumber(detail.convertedQuantityRounded ?? detail.convertedQuantity),
        convertedUnitMeasureName: material?.unitMeasure?.symbol || material?.unitMeasure?.name,
        projectConvertedQuantity: projectQuantity,
        convertedQuantityDifference: recordedConvertedQuantityDifference(
            detail.convertedQuantity, detail.projectConvertedQuantity, detail.convertedQuantityDifference
        ),
        detailFulfillmentStatusName: detail.fulfillmentStatus?.name,
        historicalDeliveryReference: issue.historicalDeliveryBatch?.id ?? '',
        historicalDeliveryReason: issue.historicalDeliveryBatch?.reason ?? '',
        historicalDeliveryRegisteredAt: issue.historicalDeliveryBatch ? formatDateLongWithTime(issue.historicalDeliveryBatch.createdAt) : '',
        historicalDeliveryNote: issue.historicalDeliveryBatch ? 'Entrega histórica sin descuento de stock. Monto entregado y cantidad de proyecto sin verificar.' : '',
        ...(includeCosts && mapIssueCosts(
            projectQuantity, detail.suppliedMaxUnitCost ?? detail.maxUnitCost,
            detail.suppliedUnitCost ?? detail.maxUnitCost
        ))
    };
};

const mapGoodsIssueDetailRows = function* (goodsIssues, { supplierId = '', materialId = '', includeCosts = false } = {}) {
    for (const issue of goodsIssues) {
        const requestDate = formatDateLongWithTime(issue.requestDate);
        for (const detail of issue.details || []) {
            if (detail.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.CANCELED
                || (supplierId && detail.supplierId !== supplierId)
                || (materialId && detail.materialId !== materialId)) continue;

            yield mapIssueDetailRow({ issue, detail, material: getMaterialDetailSpecification(detail), requestDate, includeCosts });
        }
    }
};

const mapWasteIssueDetailRows = function* (wasteIssues, includeCosts) {
    for (const issue of wasteIssues) {
        const requestDate = formatDateLongWithTime(issue.requestDate);
        for (const detail of issue.details || []) {
            if (detail.fulfillmentStatus?.name === FULFILLMENT_STATUS_NAMES.CANCELED) continue;

            yield mapIssueDetailRow({
                issue,
                detail,
                material: detail.waste,
                requestDate,
                includeCosts
            });
        }
    }
};

export const findWarehouseReportRows = async function* ({
    search = '',
    inventoryScope = 'activeOrStock',
    type = null,
    orderBy = 'name',
    orderDir = 'asc'
} = {}, tx) {
    const scopeFilter = {
        active: { isActive: true },
        inStock: { currentStock: { not: 0 } },
        activeOrStock: { OR: [{ isActive: true }, { currentStock: { not: 0 } }] }
    };
    const where = { AND: [scopeFilter[inventoryScope] || scopeFilter.activeOrStock] };

    if (type) where.AND.push({ material: { type } });

    if (search) where.AND.push({
        material: { name: { contains: search, mode: 'insensitive' } }
    });

    for await (const materials of findBatches({
        model: getDb(tx).supplierMaterial,
        query: {
            where,
            select: { id: true, ...INVENTORY_REPORT_MATERIAL_SELECT },
            orderBy: [orderBy === 'minStock' ? { minStock: orderDir } : { material: { [orderBy]: orderDir } }, { id: 'asc' }]
        }
    })) {
        yield* mapMaterialRows(materials);
    }
};

export const findConsumableSummaryReportRows = async function* ({
    inventoryScope, search, orderDir, includeCosts
}, tx) {
    for await (const balances of findBatches({
        query: {},
        fetchPage: async ({ skip, take, cursor }) => (await findConsumableBalances({
            skip, take, cursor, search, orderDir, canReadCosts: includeCosts,
            onlyInStock: inventoryScope === 'inStock',
            includeCounts: false
        }, tx)).data
    })) {
        yield* mapMaterialRows(balances.map(balance => ({
            ...balance, convertedQuantityRounded: roundConvertedQuantity(balance.convertedQuantity)
        })));
    }
};

export const findGoodsIssueReportRows = async function* ({
    type,
    search = '',
    startDate = '',
    endDate = '',
    fulfillmentStatusId = '',
    observationsSearch = '',
    clientId = '',
    departmentId = '',
    personId = '',
    itemId = '',
    accesses = [],
    includeCosts = false,
    orderBy = 'referenceNumber',
    orderDir = 'desc'
} = {}) {
    for await (const page of findBatches({
        batchSize: QUERY_BATCH_SIZES.DOCUMENTS,
        fetchPage: async query => (await findAllGoodsIssues({ ...query, includeCounts: false, includeCosts })).data,
        query: {
            type,
            search,
            startDate,
            endDate,
            fulfillmentStatusId,
            observationsSearch,
            clientId,
            departmentId,
            personId,
            itemId,
            orderBy,
            orderDir,
            accesses
        }
    })) yield* mapGoodsIssueDetailRows(page, { includeCosts });
};

export const findWasteIssueReportRows = async function* ({
    search = '',
    startDate = '',
    endDate = '',
    fulfillmentStatusId = '',
    observationsSearch = '',
    clientId = '',
    departmentId = '',
    personId = '',
    itemId = '',
    accesses = [],
    includeCosts = false,
    orderBy = 'referenceNumber',
    orderDir = 'desc'
} = {}) {
    for await (const page of findBatches({
        batchSize: QUERY_BATCH_SIZES.DOCUMENTS,
        fetchPage: async query => (await findAllWasteIssues({ ...query, includeCounts: false })).data,
        query: {
            search,
            startDate,
            endDate,
            fulfillmentStatusId,
            observationsSearch,
            clientId,
            departmentId,
            personId,
            itemId,
            accesses,
            orderBy,
            orderDir
        }
    })) yield* mapWasteIssueDetailRows(page, includeCosts);
};

export const findSupplierReportRows = async function* ({ search = '', orderBy = 'tradeName', orderDir = 'asc' } = {}) {
    for await (const page of findBatches({
        batchSize: QUERY_BATCH_SIZES.SUPPLIERS,
        query: { search, orderBy, orderDir },
        fetchPage: async query => (await findAllSuppliers({ ...query, includeCounts: false })).data
    })) yield* page;
};

export const findWasteReportRows = async function* ({
    search = '',
    supplierId = null,
    inventoryScope = 'activeOrStock',
    orderBy = 'name',
    orderDir = 'asc'
} = {}, tx) {
    const scopeFilter = {
        active: { isActive: true },
        inStock: { currentStock: { not: 0 } },
        activeOrStock: { OR: [{ isActive: true }, { currentStock: { not: 0 } }] }
    };
    const where = { AND: [scopeFilter[inventoryScope] || scopeFilter.activeOrStock] };

    if (search) where.AND.push({
        OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { supplier: { tradeName: { contains: search, mode: 'insensitive' } } }
        ]
    });

    if (supplierId) where.AND.push({ supplierId });

    const orderMap = {
        name: { name: orderDir },
        base: { base: orderDir },
        height: { height: orderDir }
    };
    for await (const page of findBatches({
        model: getDb(tx).waste,
        query: { where, select: WASTE_REPORT_SELECT, orderBy: [orderMap[orderBy] || orderMap.name, { id: 'asc' }] }
    })) yield* mapWasteRows(page);
};

export const readInventorySnapshot = (read) => getDb().$transaction(async tx => {
    // La época evita que la zona de la sesión cambie la hora del corte al leerla.
    const [{ epochMillis }] = await tx.$queryRaw`
        SELECT (extract(epoch FROM statement_timestamp()) * 1000)::double precision AS "epochMillis"
    `;
    return read(tx, new Date(epochMillis));
}, { isolationLevel: 'RepeatableRead', maxWait: 1500, timeout: 30000 });
