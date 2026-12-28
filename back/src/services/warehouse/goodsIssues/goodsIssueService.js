import { executeDocumentOperation } from '../documentOperationService.js';
import { supplyGoodsIssue } from './goodsIssueDetailService.js';
import { buildInitialIssueSupplyDetails } from '../issues/issueSupplyRules.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { withIssueReturnConditions, withConsumableIssueValuation } from '../../../repository/warehouse/issueDetailRepository.js';
import {
    GoodsIssueNotFound,
    GoodsIssueRequesterPersonNotFound,
    GoodsIssueUpdateDatabaseError,
    GoodsIssueAdvisorPersonNotFound,
    GoodsIssueNotPendingConflict,
    GoodsIssueCreateDatabaseError,
    GoodsIssueInternalClientAdvisorDepartmentConflict,
    GoodsIssueInternalClientProjectNumberConflict,
    GoodsIssueSuppliedConflict
} from "../../../errors/warehouse/goodsIssueError.js";
import { createServiceLogger, getModelLogContext } from "../../../utils/logger.js";

import { getDb } from "../../../repository/baseRepository.js";
import { lockGoodsIssue } from "../../../repository/warehouse/documentLockRepository.js";
import { HISTORICAL_DELIVERY_SELECT } from '../issues/historicalDeliverySelect.js';
import {
    generateYearlyReferenceNumber,
    throwIfReferenceNumberAlreadyExists
} from "../../document/referenceNumberService.js";
import { findFulfillmentStatusIdByName } from "../fulfillmentStatusService.js";
import { buildGoodsIssueContextWhere, buildGoodsIssueDetails } from "./goodsIssueHelpers.js";
import { executeServiceOperation, handleServiceError } from "../../serviceErrorHandler.js";
import { buildDateRangeFilter } from "../../../utils/requestQueryUtils.js";
import { assertIssueDepartmentAccess, buildIssueDepartmentWhere, resolveIssueImmediateSupply } from '../issues/issueAccessService.js';
import { FULFILLMENT_STATUS_NAMES, GOODS_ISSUE_STATUS_NAMES } from "../../../shared/constants/fulfillmentStatuses.js";
import { MATERIAL_TYPES } from '../../../shared/constants/inventory.js';
import { DOCUMENT_REFERENCE_TYPES } from "../../../constants/documentReferenceTypes.js";
import { EXTERNAL_ISSUE_DESTINATION_SELECT, resolveIssueHeaderData } from "../issues/issueHeaderService.js";
import { GOODS_ISSUE_DETAIL_READ_SELECT, GOODS_ISSUE_DETAIL_SELECT } from "./goodsIssueDetailSelect.js";
import { assertIssueCanAppendDetails, assertIssueNotCanceled, assertIssueNotHistorical, resolveIssueDocumentEdit } from "../issues/issueFulfillmentRules.js";

const serviceLogger = createServiceLogger('warehouse.goodsIssues.goodsIssueService');

const FLOAT_EPSILON = 0.000001;

const GOODS_ISSUE_HEADER_ERROR_TYPES = {
    RequesterNotFound: GoodsIssueRequesterPersonNotFound,
    AdvisorNotFound: GoodsIssueAdvisorPersonNotFound,
    ClientAdvisorConflict: GoodsIssueInternalClientAdvisorDepartmentConflict,
    ProjectNumberConflict: GoodsIssueInternalClientProjectNumberConflict
};

export const findAllGoodsIssues = async ({
    cursor,
    skip = 0,
    take = 10,
    search = '',
    startDate = '',
    endDate = '',
    fulfillmentStatusId = '',
    observationsSearch = '',
    clientId = '',
    departmentId = '',
    personId = '',
    itemId = '',
    orderBy = 'referenceNumber',
    orderDir = 'desc',
    type = MATERIAL_TYPES.MATERIAL,
    accesses = [],
    includeCounts = true,
    includeDetails = true,
    includeCosts = false,
    includeReturnCondition = false,
    id = null
}) => {

    const db = getDb();
    const where = {
        ...(id && { id }),
        ...(itemId && { AND: [{ details: { some: { materialId: itemId } } }] }),
        ...buildGoodsIssueContextWhere(type),
        ...buildDateRangeFilter({ field: 'requestDate', startDate, endDate }),
        ...(clientId && { clientId }),
        ...buildIssueDepartmentWhere({ accesses, departmentId }),
        ...(personId && { requesterId: personId }),
        ...(search && {
            OR: [
                {
                    referenceNumber: {
                        contains: search,
                        mode: 'insensitive'
                    }
                },
                {
                    projectNumber: {
                        contains: search,
                        mode: 'insensitive'
                    }
                }
            ]
        }),
        ...(fulfillmentStatusId && {
            fulfillmentStatusId
        }),
        ...(observationsSearch && {
            observations: {
                contains: observationsSearch,
                mode: 'insensitive'
            }
        })
    };

    const page = await findPage({
        model: db.goodsIssue,
        totalWhere: where,
        hasFilters: false,
        includeCounts,
        query: {
            skip,
            take,
            ...(cursor && { cursor }),
            where,
            orderBy: [{ [orderBy]: orderDir }, { id: 'asc' }],
            include: {
                historicalDeliveryBatch: { select: HISTORICAL_DELIVERY_SELECT },
                status: true,
                fulfillmentStatus: true,
                details: includeDetails && {
                    where: {
                        OR: [
                            {
                                fulfillmentStatus: {
                                    is: { name: { not: FULFILLMENT_STATUS_NAMES.CANCELED } }
                                }
                            },
                            {
                                goodsIssue: {
                                    fulfillmentStatus: {
                                        is: { name: FULFILLMENT_STATUS_NAMES.CANCELED }
                                    }
                                }
                            }
                        ]
                    },
                    select: GOODS_ISSUE_DETAIL_READ_SELECT
                }
            }
        }
    });
    const valuedPage = type === MATERIAL_TYPES.CONSUMABLE && includeDetails && includeCosts
        ? await withConsumableIssueValuation({ db, page })
        : page;
    return includeReturnCondition ? withIssueReturnConditions({ db, page: valuedPage }) : valuedPage;
};

export const createGoodsIssue = async ({ goodsIssueDto, type = MATERIAL_TYPES.MATERIAL, accesses = [], userId, operation }) => {

    let referenceNumber = null;

    try {

        const { requesterId, advisorId, departmentId, clientId, details, supplyImmediately: requested, ...goodsIssueData } = goodsIssueDto;
        assertIssueDepartmentAccess({ accesses, departmentId });

        const supplyImmediately = resolveIssueImmediateSupply({ accesses, requested, permission: PERMISSIONS.GOODS_ISSUE_DETAILS_MANAGE });

        const referenceType = type === MATERIAL_TYPES.CONSUMABLE
            ? DOCUMENT_REFERENCE_TYPES.CONSUMABLE_GOODS_ISSUE
            : DOCUMENT_REFERENCE_TYPES.GOODS_ISSUE;

        const result = await executeDocumentOperation({
            operation,
            command: { action: 'issue:create', type, goodsIssueDto }
        }, async tx => {
            const headerData = await resolveIssueHeaderData({
                tx,
                requesterId,
                advisorId,
                departmentId,
                clientId,
                issueData: goodsIssueData,
                errorTypes: GOODS_ISSUE_HEADER_ERROR_TYPES,
                accesses,
                statusName: GOODS_ISSUE_STATUS_NAMES.APPROVED
            });

            const pendingFulfillmentStatusId = await findFulfillmentStatusIdByName({ tx, name: FULFILLMENT_STATUS_NAMES.PENDING });

            const processedDetails = await buildGoodsIssueDetails({
                tx,
                details,
                initialFulfillmentStatusId: pendingFulfillmentStatusId,
                type,
                supplyImmediately
            });

            referenceNumber = await generateYearlyReferenceNumber({ type: referenceType, tx });

            const goodsIssue = await tx.goodsIssue.create({
                data: {
                    ...headerData,
                    type,
                    referenceNumber,
                    fulfillmentStatus: {
                        connect: {
                            name: FULFILLMENT_STATUS_NAMES.PENDING
                        }
                    },
                    details: {
                        createMany: {
                            data: processedDetails
                        }
                    }
                },
                include: {
                    details: {
                        select: GOODS_ISSUE_DETAIL_SELECT
                    }
                }
            });

            if (supplyImmediately) {
                const supplied = await supplyGoodsIssue({
                    id: goodsIssue.id, type, tx, userId,
                    goodsIssueDto: { details: buildInitialIssueSupplyDetails(goodsIssue.details) }
                });
                return { goodsIssue: { ...goodsIssue, ...supplied } };
            }
            return { goodsIssue };
        });

        return result.goodsIssue;

    } catch (err) {
        throwIfReferenceNumberAlreadyExists({ err, referenceNumber });

        handleServiceError({
            logger: serviceLogger,
            error: err,
            operation: 'warehouse.goodsIssues.goodsIssueService.createGoodsIssue',
            model: 'goodsIssue',
            data: goodsIssueDto,
            fallbackError: new GoodsIssueCreateDatabaseError()
        });
    }
};

const authorizeGoodsIssueReplay = ({ id, accesses, type }) => async tx => {
    const issue = await tx.goodsIssue.findUnique({
        where: { id, ...buildGoodsIssueContextWhere(type), ...buildIssueDepartmentWhere({ accesses }) },
        select: { id: true }
    });
    if (!issue) throw new GoodsIssueNotFound();
};

export const updateGoodsIssue = async ({ id, goodsIssueDto, type = MATERIAL_TYPES.MATERIAL, accesses = [], operation }) => {

    try {

        const { requesterId, advisorId, departmentId, clientId, details, removedDetailIds, expectedUpdatedAt, ...goodsIssueData } = goodsIssueDto;

        const updatedGoodsIssue = await executeDocumentOperation({
            operation,
            command: { action: 'issue:update', type, id, goodsIssueDto },
            authorizeReplay: authorizeGoodsIssueReplay({ id, accesses, type })
        }, async tx => {
            await lockGoodsIssue({ tx, id });
            const goodsIssue = await tx.goodsIssue.findUnique({
                where: { id, ...buildGoodsIssueContextWhere(type), ...buildIssueDepartmentWhere({ accesses }) },
                select: {
                    id: true,
                    departmentId: true,
                    clientId: true,
                    historicalDeliveryBatchId: true,
                    ...EXTERNAL_ISSUE_DESTINATION_SELECT,
                    status: true,
                    fulfillmentStatus: true,
                    updatedAt: true,
                    details: {
                        select: {
                            id: true,
                            materialId: true,
                            supplierId: true,
                            materialName: true,
                            supplierName: true,
                            materialType: true,
                            materialSpecification: true,
                            quantity: true,
                            suppliedQuantity: true,
                            isSupplied: true,
                            fulfillmentStatus: { select: { name: true } }
                        }
                    }
                }
            });

            if (!goodsIssue) throw new GoodsIssueNotFound();
            assertIssueDepartmentAccess({ accesses, departmentId, currentDepartmentId: goodsIssue.departmentId });
            assertIssueNotHistorical(goodsIssue);

            const changesDocument = removedDetailIds !== undefined;
            const edit = changesDocument && resolveIssueDocumentEdit({
                issue: goodsIssue, expectedUpdatedAt, removedDetailIds, addedDetails: details
            });
            if (!changesDocument) {
                if (goodsIssue.fulfillmentStatus?.name !== FULFILLMENT_STATUS_NAMES.PENDING) throw new GoodsIssueNotPendingConflict();
                const hasSuppliedInAnyDetail = goodsIssue.details.some(
                    detail => Number(detail.suppliedQuantity ?? 0) > FLOAT_EPSILON || detail.isSupplied
                );
                if (hasSuppliedInAnyDetail) throw new GoodsIssueSuppliedConflict();
            }

            const headerData = await resolveIssueHeaderData({
                tx,
                requesterId,
                advisorId,
                departmentId,
                clientId,
                issueData: goodsIssueData,
                errorTypes: GOODS_ISSUE_HEADER_ERROR_TYPES,
                accesses, updateTarget: { model: 'goodsIssue', record: goodsIssue },
                statusName: GOODS_ISSUE_STATUS_NAMES.APPROVED
            });

            const processedDetails = details.length ? await buildGoodsIssueDetails({
                tx,
                details,
                initialFulfillmentStatusId: await findFulfillmentStatusIdByName({ tx, name: FULFILLMENT_STATUS_NAMES.PENDING }),
                type,
                previousDetails: changesDocument ? [] : goodsIssue.details
            }) : [];

            if (!changesDocument || removedDetailIds.length) {
                await tx.goodsIssueDetail.deleteMany({
                    where: { goodsIssueId: id, ...(changesDocument && { id: { in: removedDetailIds } }) }
                });
            }
            if (processedDetails.length) {
                await tx.goodsIssueDetail.createMany({
                    data: processedDetails.map(detail => ({ ...detail, goodsIssueId: id }))
                });
            }

            return await tx.goodsIssue.update({
                where: { id, ...buildGoodsIssueContextWhere(type) },
                data: {
                    ...headerData,

                    fulfillmentStatus: {
                        connect: {
                            name: edit?.fulfillmentStatus ?? FULFILLMENT_STATUS_NAMES.PENDING
                        }
                    }
                },
                include: {
                    details: {
                        select: GOODS_ISSUE_DETAIL_SELECT
                    },
                    status: true,
                    fulfillmentStatus: true
                }
            });
        });

        return updatedGoodsIssue;

    } catch (err) {
        handleServiceError({
            logger: serviceLogger,
            error: err,
            operation: 'warehouse.goodsIssues.goodsIssueService.updateGoodsIssue',
            model: 'goodsIssue',
            data: { id, ...goodsIssueDto },
            fallbackError: new GoodsIssueUpdateDatabaseError()
        });
    }
};

export const appendGoodsIssueDetails = ({ id, details, type, accesses = [], operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.goodsIssues.goodsIssueService.appendGoodsIssueDetails',
    model: 'goodsIssue',
    data: { id, details },
    fallbackError: new GoodsIssueUpdateDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'issue:append', type, id, details },
        authorizeReplay: authorizeGoodsIssueReplay({ id, accesses, type })
    }, async tx => {
        await lockGoodsIssue({ tx, id });
        const issue = await tx.goodsIssue.findUnique({
            where: { id, ...buildGoodsIssueContextWhere(type), ...buildIssueDepartmentWhere({ accesses }) },
            select: { historicalDeliveryBatchId: true, status: true, fulfillmentStatus: true }
        });
        if (!issue) throw new GoodsIssueNotFound();
        assertIssueCanAppendDetails(issue);

        const initialFulfillmentStatusId = await findFulfillmentStatusIdByName({
            tx, name: FULFILLMENT_STATUS_NAMES.PENDING
        });
        const rows = await buildGoodsIssueDetails({ tx, details, initialFulfillmentStatusId, type });

        await tx.goodsIssue.update({
            where: { id },
            data: {
                fulfillmentStatus: { connect: { name: FULFILLMENT_STATUS_NAMES.PARTIAL } },
                details: { createMany: { data: rows } }
            },
            select: { id: true }
        });
    })
});

export const updateGoodsIssueHeader = async ({ id, goodsIssueDto, type = MATERIAL_TYPES.MATERIAL, accesses = [], operation }) => {

    try {

        const { requesterId, advisorId, departmentId, clientId, ...goodsIssueData } = goodsIssueDto;

        const updatedGoodsIssue = await executeDocumentOperation({
            operation,
            command: { action: 'issue:header', type, id, goodsIssueDto },
            authorizeReplay: authorizeGoodsIssueReplay({ id, accesses, type })
        }, async tx => {
            await lockGoodsIssue({ tx, id });
            const goodsIssue = await tx.goodsIssue.findUnique({
                where: { id, ...buildGoodsIssueContextWhere(type), ...buildIssueDepartmentWhere({ accesses }) },
                select: { id: true, departmentId: true, clientId: true, ...EXTERNAL_ISSUE_DESTINATION_SELECT, historicalDeliveryBatchId: true, status: { select: { name: true } }, fulfillmentStatus: { select: { name: true } } }
            });

            if (!goodsIssue) throw new GoodsIssueNotFound();
            assertIssueDepartmentAccess({ accesses, departmentId, currentDepartmentId: goodsIssue.departmentId });
            assertIssueNotHistorical(goodsIssue);

            assertIssueNotCanceled(goodsIssue);

            const headerData = await resolveIssueHeaderData({
                tx,
                requesterId,
                advisorId,
                departmentId,
                clientId,
                issueData: goodsIssueData,
                errorTypes: GOODS_ISSUE_HEADER_ERROR_TYPES,
                accesses, updateTarget: { model: 'goodsIssue', record: goodsIssue },
                statusName: GOODS_ISSUE_STATUS_NAMES.APPROVED
            });

            return tx.goodsIssue.update({
                where: { id, ...buildGoodsIssueContextWhere(type) },
                data: {
                    ...headerData
                },
                include: {
                    details: {
                        select: GOODS_ISSUE_DETAIL_SELECT
                    },
                    status: true,
                    fulfillmentStatus: true
                }
            });

        });

        return updatedGoodsIssue;

    } catch (err) {
        handleServiceError({
            logger: serviceLogger,
            error: err,
            operation: 'warehouse.goodsIssues.goodsIssueService.updateGoodsIssueHeader',
            model: 'goodsIssue',
            data: { id, ...goodsIssueDto },
            fallbackError: new GoodsIssueUpdateDatabaseError()
        });
    }
};
