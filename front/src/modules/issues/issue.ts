import type { LookupItem, LookupState } from '../../shared/lookup.js';
import type { RecordQuery } from '../../shared/list.js';
import type { HistoricalDeliveryEvidence } from './historicalDelivery.js';
import type { ISSUE_RETURN_CONDITIONS } from '@nexus/issue-statuses';

export type IssueReturnCondition =
    (typeof ISSUE_RETURN_CONDITIONS)[keyof typeof ISSUE_RETURN_CONDITIONS];

export type IssueResource = 'materials' | 'consumables' | 'wastes';
export type IssueMode = 'create' | 'edit' | 'header' | 'append' | 'view' | 'supply' | 'return';
export type IssueRequesterType = 'internal' | 'external';
export interface IssueRow {
    historicalDelivery?: HistoricalDeliveryEvidence;
    id: string;
    referenceNumber: string;
    requestDate: string;
    requesterId: string;
    requesterName: string;
    externalIssueProviderId?: string;
    externalIssueProviderName?: string;
    historicalExternalContactName?: string;
    advisorId: string;
    advisorName: string;
    clientId: string;
    clientName: string;
    departmentId: string;
    departmentName: string;
    projectNumber: string;
    observations: string;
    status: string;
    fulfillmentStatus: string;
    returnCondition?: IssueReturnCondition;
}
export interface IssueDetail {
    sku?: string;
    id: string;
    itemId: string;
    supplierId: string;
    supplierName?: string;
    name: string;
    base: number | null;
    height: number | null;
    presentation: string;
    unitMeasure: string;
    quantity: number;
    rollGroup?: number;
    rollLength?: number;
    convertedQuantity: number;
    suppliedQuantity: number;
    quantityToSupply: string;
    returnedQuantity: number;
    maxUnitCost: number | null;
    deliveredAmount?: number;
    projectConvertedQuantity: string;
    convertedQuantityDifference?: number;
    isSupplied: boolean;
    isOriginallySupplied: boolean;
    isCanceled: boolean;
    fulfillmentStatus?: string;
}
export type IssueSupplyChanges = Partial<
    Pick<IssueDetail, 'isSupplied' | 'quantityToSupply' | 'projectConvertedQuantity' | 'rollGroup'>
>;
export interface IssueDocument extends IssueRow {
    updatedAt: string;
    details: IssueDetail[];
}
export interface IssueValues {
    requesterType: IssueRequesterType;
    externalIssueProviderId: string;
    clientId: string;
    advisorId: string;
    departmentId: string;
    requesterId: string;
    projectNumber: string;
    requestDate: string;
    observations: string;
    details: IssueDetail[];
}
export type IssueField = keyof IssueValues;
export type IssueWriteMode = 'create' | 'edit' | 'header' | 'append' | 'supply';
export type IssueOpenMode = 'edit' | 'view' | 'supply' | 'return';
export type IssueWriteTarget =
    | { mode: 'create'; document?: never }
    | { mode: Exclude<IssueWriteMode, 'create'>; document: IssueDocument };
export type IssueTarget = IssueWriteTarget | { mode: 'view' | 'return'; document: IssueDocument };
export interface IssueFilters {
    startDate: string;
    endDate: string;
    clientId: string;
    departmentId: string;
    personId: string;
    itemId: string;
    fulfillmentStatusId: string;
    observationsSearch: string;
}
export type IssueQuery = RecordQuery & IssueFilters;
export type IssueLookup = 'clients' | 'departments' | 'persons' | 'statuses' | 'items';
export interface IssueHeaderSelect {
    field: 'clientId' | 'advisorId' | 'departmentId' | 'requesterId' | 'externalIssueProviderId';
    kind: 'clients' | 'advisors' | 'departments' | 'requesters' | 'externalProviders';
    label: string;
    state: LookupState;
    initialOption?: LookupItem;
    createLabel?: string;
    isDisabled: boolean;
    hint: string;
}
export interface IssueFilterSelect {
    field: 'clientId' | 'departmentId' | 'personId' | 'fulfillmentStatusId' | 'itemId';
    kind: 'clients' | 'departments' | 'persons' | 'statuses' | 'items';
    label: string;
    state: LookupState;
    isDisabled: boolean;
    hint: string;
}
