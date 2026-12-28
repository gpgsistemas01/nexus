import { executeDocumentOperation } from '../documentOperationService.js';
import { supplyWasteIssue } from './wasteIssueDetailService.js';
import { buildInitialIssueSupplyDetails } from '../issues/issueSupplyRules.js';
import { PERMISSIONS } from '../../../shared/constants/permissions.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { withIssueReturnConditions } from '../../../repository/warehouse/issueDetailRepository.js';
import { DOCUMENT_REFERENCE_TYPES } from '../../../constants/documentReferenceTypes.js';
import { PRISMA_ERROR_CODES } from '../../../constants/prisma.js';
import { EXTERNAL_ISSUE_DESTINATION_SELECT } from '../issues/issueHeaderService.js';
import { FULFILLMENT_STATUS_NAMES } from '../../../shared/constants/fulfillmentStatuses.js';
import {
    WasteIssueAlreadySuppliedConflict,
    WasteIssueDuplicateWasteConflict,
    WasteIssueNotFound,
    WasteIssueCreateDatabaseError,
    WasteIssueUpdateDatabaseError,
} from '../../../errors/warehouse/wasteIssueError.js';
import { getDb } from '../../../repository/baseRepository.js';
import { lockWasteIssue } from '../../../repository/warehouse/documentLockRepository.js';
import {
    buildWasteIssueDetails,
    normalizeWasteIssueResponse,
    resolveWasteIssueHeaderData,
    WASTE_ISSUE_INCLUDE
} from './wasteIssueHelpers.js';
import { generateYearlyReferenceNumber } from '../../document/referenceNumberService.js';
import { createServiceLogger } from '../../../utils/logger.js';
import { executeServiceOperation } from '../../serviceErrorHandler.js';
import { findWasteIssueFulfillmentStatusIds } from './wasteIssueFulfillmentService.js';
import { buildDateRangeFilter } from '../../../utils/requestQueryUtils.js';
import { assertIssueDepartmentAccess, buildIssueDepartmentWhere, resolveIssueImmediateSupply } from '../issues/issueAccessService.js';
import { assertIssueCanAppendDetails, assertIssueNotCanceled, assertIssueNotHistorical, resolveIssueDocumentEdit } from '../issues/issueFulfillmentRules.js';

const serviceLogger = createServiceLogger('warehouse.wasteIssues.wasteIssueService');

export const findAllWasteIssues = async ({
    cursor,
    skip = 0,
    take = 10,
    search = '',
    startDate = '',
    endDate = '',
    clientId = '',
    departmentId = '',
    accesses = [],
    personId = '',
    itemId = '',
    fulfillmentStatusId = '',
    observationsSearch = '',
    includeCounts = true,
    includeDetails = true,
    includeReturnCondition = false,
    id = null,
    orderBy = 'requestDate',
    orderDir = 'desc'
}) => {

    const db = getDb();
    const sortableFields = new Set([
        'referenceNumber',
        'requestDate',
        'departmentName',
        'projectNumber',
        'clientName',
        'observations'
    ]);
    const where = {
        ...(id && { id }),
        ...(itemId && { AND: [{ details: { some: { wasteId: itemId } } }] }),
        ...buildDateRangeFilter({ field: 'requestDate', startDate, endDate }),
        ...(clientId && { clientId }),
        ...buildIssueDepartmentWhere({ accesses, departmentId }),
        ...(personId && { requesterId: personId }),
        ...(fulfillmentStatusId && { fulfillmentStatusId }),
        ...(observationsSearch && {
            observations: { contains: observationsSearch, mode: 'insensitive' }
        }),
        ...(search && {
            OR: [
                { referenceNumber: { contains: search, mode: 'insensitive' } },
                { details: { some: { materialName: { contains: search, mode: 'insensitive' } } } }
            ]
        })
    };

    const page = await findPage({
        model: db.wasteIssue,
        totalWhere: where,
        hasFilters: false,
        includeCounts,
        query: {
            skip,
            take,
            ...(cursor && { cursor }),
            where,
            include: { ...WASTE_ISSUE_INCLUDE, details: includeDetails ? WASTE_ISSUE_INCLUDE.details : false },
            orderBy: [{ [sortableFields.has(orderBy) ? orderBy : 'requestDate']: orderDir }, { id: 'asc' }]
        }
    });

    const normalized = { ...page, data: page.data.map(normalizeWasteIssueResponse) };
    return includeReturnCondition ? withIssueReturnConditions({ db, page: normalized, isWaste: true }) : normalized;
};

const createWasteIssueInTransaction = async ({ tx, wasteIssueDto, userId, supplyImmediately, accesses }) => {

    const statusIds = await findWasteIssueFulfillmentStatusIds(tx);
    const pendingStatusId = statusIds.get(FULFILLMENT_STATUS_NAMES.PENDING);
    const { details: requestedDetails, ...headerDto } = wasteIssueDto;
    const details = await buildWasteIssueDetails({
        tx,
        details: requestedDetails,
        fulfillmentStatusId: pendingStatusId,
        supplyImmediately
    });
    const headerData = await resolveWasteIssueHeaderData({ tx, dto: headerDto, accesses });
    const referenceNumber = await generateYearlyReferenceNumber({ type: DOCUMENT_REFERENCE_TYPES.WASTE_ISSUE, tx });

    const issue = await tx.wasteIssue.create({
        data: {
            ...headerData,
            referenceNumber,
            createdBy: { connect: { id: userId } },
            fulfillmentStatus: { connect: { id: pendingStatusId } },
            details: { create: details }
        },
        include: WASTE_ISSUE_INCLUDE
    });

    if (supplyImmediately) return supplyWasteIssue({
        id: issue.id, tx,
        wasteIssueDto: { details: buildInitialIssueSupplyDetails(issue.details) }
    });
    return normalizeWasteIssueResponse(issue);
};

export const createWasteIssue = async ({ wasteIssueDto, userId, accesses = [], operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.wasteIssues.wasteIssueService.createWasteIssue',
    model: 'wasteIssue',
    data: wasteIssueDto,
    fallbackError: new WasteIssueCreateDatabaseError(),
    action: () => {
        assertIssueDepartmentAccess({ accesses, departmentId: wasteIssueDto.departmentId });
        const { supplyImmediately: requested, ...issueData } = wasteIssueDto;
        const supplyImmediately = resolveIssueImmediateSupply({
            accesses, requested, permission: PERMISSIONS.WASTE_ISSUES_SUPPLY
        });
        return executeDocumentOperation({
            operation,
            command: { action: 'waste-issue:create', wasteIssueDto }
        }, tx => createWasteIssueInTransaction({ tx, wasteIssueDto: issueData, userId, supplyImmediately, accesses }));
    }
});

const authorizeWasteIssueReplay = ({ id, accesses }) => async tx => {
    const issue = await tx.wasteIssue.findUnique({
        where: { id, ...buildIssueDepartmentWhere({ accesses }) },
        select: { id: true }
    });
    if (!issue) throw new WasteIssueNotFound();
};

const updateWasteIssueInTransaction = async ({ tx, id, wasteIssueDto, accesses }) => {
    await lockWasteIssue({ tx, id });

    const current = await tx.wasteIssue.findUnique({
        where: { id, ...buildIssueDepartmentWhere({ accesses }) },
        include: { details: { include: { fulfillmentStatus: { select: { name: true } } } }, status: true, fulfillmentStatus: true }
    });

    if (!current) throw new WasteIssueNotFound();
    assertIssueDepartmentAccess({ accesses, departmentId: wasteIssueDto.departmentId, currentDepartmentId: current.departmentId });
    assertIssueNotHistorical(current);
    assertIssueNotCanceled(current);
    const { details: requestedDetails, removedDetailIds, expectedUpdatedAt, ...headerDto } = wasteIssueDto;
    const changesDocument = removedDetailIds !== undefined;
    const edit = changesDocument && resolveIssueDocumentEdit({
        issue: current, expectedUpdatedAt, removedDetailIds, addedDetails: requestedDetails
    });
    if (changesDocument) {
        const existingWasteIds = new Set(edit.retainedDetails.map(detail => detail.wasteId));
        if (requestedDetails.some(detail => existingWasteIds.has(detail.wasteId))) {
            throw new WasteIssueDuplicateWasteConflict();
        }
    } else if (current.details.some(detail => Number(detail.suppliedQuantity) > 0)) {
        throw new WasteIssueAlreadySuppliedConflict();
    }

    const statusIds = await findWasteIssueFulfillmentStatusIds(tx);
    const details = requestedDetails.length ? await buildWasteIssueDetails({
        tx,
        details: requestedDetails,
        previousDetails: changesDocument ? [] : current.details,
        fulfillmentStatusId: statusIds.get(FULFILLMENT_STATUS_NAMES.PENDING)
    }) : [];
    const headerData = await resolveWasteIssueHeaderData({ tx, dto: headerDto, accesses, updateTarget: { model: 'wasteIssue', record: current } });
    if (!changesDocument || removedDetailIds.length) {
        await tx.wasteIssueDetail.deleteMany({
            where: { wasteIssueId: id, ...(changesDocument && { id: { in: removedDetailIds } }) }
        });
    }

    const issue = await tx.wasteIssue.update({
        where: { id },
        data: {
            ...headerData,
            fulfillmentStatus: { connect: { id: statusIds.get(edit?.fulfillmentStatus ?? FULFILLMENT_STATUS_NAMES.PENDING) } },
            ...(details.length && { details: { create: details } })
        },
        include: WASTE_ISSUE_INCLUDE
    });

    return normalizeWasteIssueResponse(issue);
};

export const updateWasteIssue = async ({ id, wasteIssueDto, accesses = [], operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.wasteIssues.wasteIssueService.updateWasteIssue',
    model: 'wasteIssue',
    data: { id, ...wasteIssueDto },
    fallbackError: new WasteIssueUpdateDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'waste-issue:update', id, wasteIssueDto },
        authorizeReplay: authorizeWasteIssueReplay({ id, accesses })
    }, tx => updateWasteIssueInTransaction({ tx, id, wasteIssueDto, accesses }))
});

export const appendWasteIssueDetails = ({ id, details, accesses = [], operation }) => executeServiceOperation({
    logger: serviceLogger,
    operation: 'warehouse.wasteIssues.wasteIssueService.appendWasteIssueDetails',
    model: 'wasteIssue',
    data: { id, details },
    fallbackError: new WasteIssueUpdateDatabaseError(),
    action: () => executeDocumentOperation({
        operation,
        command: { action: 'waste-issue:append', id, details },
        authorizeReplay: authorizeWasteIssueReplay({ id, accesses })
    }, async tx => {
        await lockWasteIssue({ tx, id });
        const issue = await tx.wasteIssue.findUnique({
            where: { id, ...buildIssueDepartmentWhere({ accesses }) },
            select: {
                historicalDeliveryBatchId: true,
                status: true,
                fulfillmentStatus: true,
                details: { select: { wasteId: true } }
            }
        });
        if (!issue) throw new WasteIssueNotFound();
        assertIssueCanAppendDetails(issue);
        const existingWasteIds = new Set(issue.details.map(detail => detail.wasteId));
        if (details.some(detail => existingWasteIds.has(detail.wasteId))) {
            throw new WasteIssueDuplicateWasteConflict();
        }

        const statusIds = await findWasteIssueFulfillmentStatusIds(tx);
        const rows = await buildWasteIssueDetails({
            tx, details, fulfillmentStatusId: statusIds.get(FULFILLMENT_STATUS_NAMES.PENDING)
        });
        await tx.wasteIssue.update({
            where: { id },
            data: {
                fulfillmentStatus: { connect: { id: statusIds.get(FULFILLMENT_STATUS_NAMES.PARTIAL) } },
                details: { create: rows }
            },
            select: { id: true }
        });
    })
});

export const updateWasteIssueHeader = async ({ id, wasteIssueDto, accesses = [], operation }) => {
    return executeServiceOperation({
        logger: serviceLogger,
        operation: 'warehouse.wasteIssues.wasteIssueService.updateWasteIssueHeader',
        model: 'wasteIssue',
        data: { id, ...wasteIssueDto },
        fallbackError: new WasteIssueUpdateDatabaseError(),
        action: () => executeDocumentOperation({
            operation,
            command: { action: 'waste-issue:header', id, wasteIssueDto },
            authorizeReplay: authorizeWasteIssueReplay({ id, accesses })
        }, async tx => {
            await lockWasteIssue({ tx, id });
            const current = await tx.wasteIssue.findUnique({
                where: { id, ...buildIssueDepartmentWhere({ accesses }) },
                select: { id: true, departmentId: true, clientId: true, ...EXTERNAL_ISSUE_DESTINATION_SELECT, historicalDeliveryBatchId: true, status: { select: { name: true } }, fulfillmentStatus: { select: { name: true } } }
            });
            if (!current) throw new WasteIssueNotFound();
            assertIssueDepartmentAccess({ accesses, departmentId: wasteIssueDto.departmentId, currentDepartmentId: current.departmentId });
            assertIssueNotHistorical(current);
            assertIssueNotCanceled(current);
            const headerData = await resolveWasteIssueHeaderData({ tx, dto: wasteIssueDto, accesses, updateTarget: { model: 'wasteIssue', record: current } });

            try {
                const issue = await tx.wasteIssue.update({
                    where: { id },
                    data: headerData,
                    include: WASTE_ISSUE_INCLUDE
                });

                return normalizeWasteIssueResponse(issue);
            } catch (error) {
                if (error?.code === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
                    throw new WasteIssueNotFound();
                }

                throw error;
            }
        })
    });
};
