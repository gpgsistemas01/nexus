export const LOOKUP_SEARCH_DELAY_MS = 500;

export interface LookupItem {
    id: string;
    title: string;
    subtitle?: string;
    data: Record<string, unknown>;
    isDisabled?: boolean;
}

export interface LookupState {
    items: LookupItem[];
    isLoading: boolean;
    error: string;
    hasMore: boolean;
    canRetry?: boolean;
}
export interface LookupQuery {
    search: string;
    page: number;
}
export interface LookupCreation {
    search: string;
    onCreated: (item: LookupItem) => void;
}
export interface ItemCreation extends LookupCreation {
    supplier: LookupItem;
}
export type OrganizationResource = 'departments' | 'roles';
export type OrganizationState = Record<OrganizationResource, LookupState>;
