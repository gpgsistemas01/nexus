import { apiClient } from './apiClient.js';
import { confirmMutation } from './recordContract.js';
import type { MutationConfirmation } from './recordContract.js';
import { isRecord } from '../utils/isRecord.js';

export interface DocumentWrite {
    path: string;
    method: 'POST' | 'PATCH';
    payload: Record<string, unknown>;
    successCode: string;
}

export type DocumentWriteSender = (
    write: DocumentWrite,
    signal: AbortSignal,
) => Promise<MutationConfirmation>;

export const requestDocumentWrite = async (
    write: DocumentWrite,
    signal: AbortSignal,
    operationId?: string,
): Promise<MutationConfirmation> => {
    const response = await apiClient.request(write.path, {
        method: write.method,
        data: write.payload,
        signal,
        ...(operationId && { headers: { 'Idempotency-Key': operationId } }),
    });
    const confirmation = confirmMutation(response, write.successCode);
    if (!isRecord(response)) return confirmation;

    const document = response.goodsReceipt ?? response.goodsIssue ?? response.wasteIssue;
    return isRecord(document) && typeof document.referenceNumber === 'string'
        ? { ...confirmation, message: `${confirmation.message} Folio ${document.referenceNumber}.` }
        : confirmation;
};
