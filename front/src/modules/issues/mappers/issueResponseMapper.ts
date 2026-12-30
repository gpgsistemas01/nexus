import { ResponseContractError } from '../../../shared/clientError.js';
import { FULFILLMENT_STATUS_NAMES, ISSUE_RETURN_CONDITIONS } from '@nexus/issue-statuses';
import { isPiecePresentation } from '@nexus/piece-quantity';
import { getFixedUnitPresentationUnit, isRollPresentation } from '@nexus/waste-measurements';
import { mapUniqueRecords, readText } from '../../../shared/http/recordContract.js';
import { numberText } from '../../../shared/utils/formatNumbers.js';
import { isRecord } from '../../../shared/utils/isRecord.js';
import { ISSUE_CONFIG } from '../issueConfig.js';
import type { IssueDocument, IssueRow, IssueDetail, IssueResource } from '../issue.js';
import type { LookupItem } from '../../../shared/lookup.js';
import type { HistoricalDeliveryEvidence } from '../historicalDelivery.js';

const createInvalidResponseError = () =>
    new ResponseContractError('El servidor devolvió una salida incompleta. Actualiza la consulta.');

const readOptionalRelation = (value: unknown): Record<string, unknown> =>
    isRecord(value) ? value : {};

const readIssueDecimal = (value: unknown, minimum = 0): number => {
    if (
        (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
        Number.isFinite(Number(value)) &&
        Number(value) >= minimum
    )
        return Number(value);

    throw createInvalidResponseError();
};

export const normalizeIssueRow = (value: unknown, resource: IssueResource): IssueRow => {
    if (
        !isRecord(value) ||
        typeof value.id !== 'string' ||
        !value.id ||
        (resource !== 'wastes' && value.type !== ISSUE_CONFIG[resource].type)
    )
        throw createInvalidResponseError();

    const requestDate = readText(value, 'requestDate');
    if (!Number.isFinite(Date.parse(requestDate))) throw createInvalidResponseError();

    const fields = [
        'referenceNumber',
        'requesterName',
        'advisorId',
        'advisorName',
        'clientId',
        'clientName',
        'departmentId',
        'departmentName',
        'projectNumber',
    ] as const;
    const header = Object.fromEntries(fields.map((key) => [key, readText(value, key)])) as Pick<
        IssueRow,
        (typeof fields)[number]
    >;
    if (value.observations != null && typeof value.observations !== 'string')
        throw createInvalidResponseError();

    const returnCondition = Object.values(ISSUE_RETURN_CONDITIONS).find(
        (condition) => condition === value.returnCondition,
    );
    if (value.returnCondition !== undefined && !returnCondition) throw createInvalidResponseError();

    return {
        ...header,
        requesterId: value.externalIssueProviderId ? '' : readText(value, 'requesterId'),
        ...(typeof value.externalIssueProviderId === 'string' && {
            externalIssueProviderId: readText(value, 'externalIssueProviderId'),
            externalIssueProviderName: readText(value, 'externalIssueProviderName'),
            ...(value.externalIssueContactId != null && {
                historicalExternalContactName: header.requesterName,
            }),
        }),
        ...(returnCondition && { returnCondition }),
        ...(value.historicalDeliveryBatch != null && {
            historicalDelivery: readHistoricalEvidence(value.historicalDeliveryBatch),
        }),
        id: value.id,
        requestDate,
        observations: value.observations ?? '',
        status: readText(readOptionalRelation(value.status), 'name'),
        fulfillmentStatus: readText(readOptionalRelation(value.fulfillmentStatus), 'name'),
    };
};

const readHistoricalEvidence = (value: unknown): HistoricalDeliveryEvidence => {
    if (
        !isRecord(value) ||
        typeof value.id !== 'string' ||
        typeof value.reason !== 'string' ||
        typeof value.cutoffDate !== 'string' ||
        !Number.isFinite(Date.parse(value.cutoffDate)) ||
        typeof value.createdAt !== 'string' ||
        !Number.isFinite(Date.parse(value.createdAt)) ||
        (value.deliveredAt !== null &&
            (typeof value.deliveredAt !== 'string' ||
                !Number.isFinite(Date.parse(value.deliveredAt)))) ||
        (value.user !== null && (!isRecord(value.user) || typeof value.user.name !== 'string'))
    )
        throw createInvalidResponseError();

    return value as unknown as HistoricalDeliveryEvidence;
};

const normalizeIssueDetail = (value: unknown, resource: IssueResource): IssueDetail => {
    if (
        !isRecord(value) ||
        typeof value.id !== 'string' ||
        !value.id ||
        typeof value.isSupplied !== 'boolean'
    )
        throw createInvalidResponseError();

    const item = readOptionalRelation(
        resource === 'wastes' ? value.waste : (value.materialSpecification ?? value.material),
    );
    if (
        !Object.keys(item).length ||
        (resource !== 'wastes' && item.type !== ISSUE_CONFIG[resource].type)
    )
        throw createInvalidResponseError();

    const unit = readOptionalRelation(item.unitMeasure);
    const fulfillmentStatus = readOptionalRelation(value.fulfillmentStatus).name;
    const quantity = readIssueDecimal(value.quantity);
    const height = item.height == null ? null : readIssueDecimal(item.height);
    const rollGroup =
        resource !== 'consumables' && value.rollGroup != null
            ? readIssueDecimal(value.rollGroup)
            : undefined;
    if (
        rollGroup !== undefined &&
        (!Number.isInteger(rollGroup) || rollGroup < 1 || height == null)
    )
        throw createInvalidResponseError();

    return {
        id: value.id,
        itemId: readText(value, resource === 'wastes' ? 'wasteId' : 'materialId'),
        supplierId:
            resource === 'wastes' || (resource === 'consumables' && value.supplierId == null)
                ? ''
                : readText(value, 'supplierId'),
        supplierName: readText(value, 'supplierName'),
        name: readText(value, 'materialName'),
        base: item.base == null ? null : readIssueDecimal(item.base),
        height: rollGroup == null ? height : quantity,
        presentation: readText(readOptionalRelation(item.presentation), 'name'),
        unitMeasure: typeof unit.symbol === 'string' ? unit.symbol : readText(unit, 'name'),
        quantity,
        ...(rollGroup != null && height != null && { rollGroup, rollLength: height }),
        quantityToSupply: '',
        convertedQuantity: readIssueDecimal(
            value.convertedQuantity ?? value.convertedQuantityRounded,
        ),
        suppliedQuantity:
            resource !== 'wastes' && value.suppliedQuantity === null
                ? 0
                : readIssueDecimal(value.suppliedQuantity),
        returnedQuantity: readIssueDecimal(value.returnedQuantity),
        maxUnitCost: value.maxUnitCost == null ? null : readIssueDecimal(value.maxUnitCost),
        ...(value.deliveredAmount != null && {
            deliveredAmount: readIssueDecimal(value.deliveredAmount),
        }),
        projectConvertedQuantity:
            value.projectConvertedQuantity == null
                ? ''
                : String(readIssueDecimal(value.projectConvertedQuantity)),
        ...(value.convertedQuantityDifference != null && {
            convertedQuantityDifference: readIssueDecimal(
                value.convertedQuantityDifference,
                -Infinity,
            ),
        }),
        isSupplied: value.isSupplied,
        isOriginallySupplied: value.isSupplied,
        fulfillmentStatus: typeof fulfillmentStatus === 'string' ? fulfillmentStatus : undefined,
        isCanceled: fulfillmentStatus === FULFILLMENT_STATUS_NAMES.CANCELED,
    };
};

export const normalizeIssueDocument = (value: unknown, resource: IssueResource): IssueDocument => {
    if (!isRecord(value) || !Array.isArray(value.details)) throw createInvalidResponseError();

    const details = mapUniqueRecords(
        value.details,
        (row) => normalizeIssueDetail(row, resource),
        createInvalidResponseError,
    );

    const updatedAt = readText(value, 'updatedAt');
    if (!Number.isFinite(Date.parse(updatedAt))) throw createInvalidResponseError();

    return { ...normalizeIssueRow(value, resource), updatedAt, details };
};

const issueItemStockText = (value: unknown, presentation: string): string | undefined => {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return;

    const stock = Number(value);
    if (!Number.isFinite(stock) || stock < 0) return;

    const countUnit = isRollPresentation(presentation)
        ? 'rollo'
        : isPiecePresentation(presentation)
          ? 'pieza'
          : '';
    const unit =
        getFixedUnitPresentationUnit({ name: presentation }) ||
        (countUnit && `${countUnit}${stock === 1 ? '' : 's'}`);
    return ['Stock:', numberText(stock), unit].filter(Boolean).join(' ');
};

export const mapIssueItemOption = (
    row: Record<string, unknown>,
    resource: IssueResource,
    showStock = false,
): LookupItem => {
    const item = resource === 'wastes' ? row : readOptionalRelation(row.material);
    // El listado de inventario se filtra por endpoint y no incluye `type`.
    if (
        resource !== 'wastes' &&
        item.type !== undefined &&
        item.type !== ISSUE_CONFIG[resource].type
    )
        throw createInvalidResponseError();

    const id = readText(item, 'id');
    const supplier = readOptionalRelation(row.supplier);
    const supplierId = resource === 'materials' ? readText(supplier, 'id') : '';
    const name = readText(item, 'name');
    const presentation = readText(readOptionalRelation(item.presentation), 'name');
    const supplierName = resource === 'consumables' ? '' : readText(supplier, 'tradeName');
    const subtitle = showStock ? issueItemStockText(row.currentStock, presentation) : undefined;
    return {
        id: supplierId ? `${id}:${supplierId}` : id,
        title: [
            name,
            item.base != null && item.height != null ? `${item.base} × ${item.height}` : '',
            presentation,
            resource === 'materials' || (resource === 'wastes' && showStock)
                ? supplierName
                    ? `Proveedor: ${supplierName}`
                    : ''
                : '',
        ]
            .filter(Boolean)
            .join(' · '),
        ...(subtitle && { subtitle }),
        data: row,
        isDisabled: row.isActive === false || item.isActive === false,
    };
};
