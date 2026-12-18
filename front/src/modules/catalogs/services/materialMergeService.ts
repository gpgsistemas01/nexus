import { successCodeMessages } from '@nexus/api-success-codes';
import { apiClient } from '../../../shared/http/apiClient.js';
import { API_PATHS } from '../../../shared/http/apiPaths.js';
import { ResponseContractError } from '../../../shared/clientError.js';
import { confirmMutation, readRecord, readText } from '../../../shared/http/recordContract.js';
import { isRecord } from '../../../shared/utils/isRecord.js';

export interface MergeMaterial {
    id: string;
    version: number;
    name: string;
    sku: string | null;
    type: string;
    base: string | null;
    height: string | null;
    presentationName: string;
    unitMeasureName: string;
    unitMeasureSymbol: string;
}

export interface MaterialMergePreview {
    source: MergeMaterial;
    target: MergeMaterial;
    revision: string;
    skuToRetain: string | null;
    offers: {
        moved: number;
        combined: number;
        combinations: {
            supplierName: string;
            sourceStock: string;
            targetStock: string;
            resultingStock: string;
        }[];
    };
    references: Record<string, number>;
    affectedReferences: number;
}

const invalid = () =>
    new ResponseContractError('El servidor devolvió una vista previa incompleta.');

const count = (value: unknown) => {
    if (!Number.isSafeInteger(value) || Number(value) < 0) throw invalid();

    return Number(value);
};

const nullableDecimal = (value: unknown) => {
    if (value === null || value === '') return null;

    if ((typeof value !== 'number' && typeof value !== 'string') || !Number.isFinite(Number(value)))
        throw invalid();

    return String(value);
};

const decimal = (record: Record<string, unknown>, field: string) => {
    const value = record[field];
    if (typeof value !== 'string' || !Number.isFinite(Number(value))) throw invalid();

    return value;
};

const readMaterial = (value: unknown): MergeMaterial => {
    const row = readRecord(value);
    if (!isRecord(row.presentation) || !isRecord(row.unitMeasure)) throw invalid();

    const sku = row.sku;
    if (sku !== null && typeof sku !== 'string') throw invalid();

    return {
        id: row.id,
        version: row.version,
        name: readText(row, 'name'),
        sku,
        type: readText(row, 'type'),
        base: nullableDecimal(row.base),
        height: nullableDecimal(row.height),
        presentationName: readText(row.presentation, 'name'),
        unitMeasureName: readText(row.unitMeasure, 'name'),
        unitMeasureSymbol: readText(row.unitMeasure, 'symbol'),
    };
};

const pairPath = (sourceId: string) =>
    `${API_PATHS.catalogs}/materials/${encodeURIComponent(sourceId)}`;

const referenceKeys = [
    'goodsReceiptDetails',
    'goodsIssueDetails',
    'movementDetails',
    'stockAdjustmentDetails',
    'goodsReceiptDetailChanges',
    'goodsIssueReturns',
    'wasteRolls',
] as const;

export const materialMergeService = {
    async suggestions(sourceId: string, signal: AbortSignal) {
        const result = await apiClient.request(`${pairPath(sourceId)}/merge-suggestions`, {
            signal,
        });
        if (!isRecord(result) || !Array.isArray(result.data) || result.data.length > 5)
            throw new ResponseContractError('No se pudieron consultar los artículos sugeridos.');

        const seen = new Set([sourceId]);
        return result.data.map((value: unknown) => {
            if (!isRecord(value) || typeof value.id !== 'string' || !value.id || seen.has(value.id))
                throw new ResponseContractError(
                    'No se pudieron consultar los artículos sugeridos.',
                );

            const title = readText(value, 'name');
            seen.add(value.id);
            return { id: value.id, title, data: {} };
        });
    },
    async preview(sourceId: string, targetId: string, signal: AbortSignal) {
        const params = new URLSearchParams({ targetId });
        const result = await apiClient.request(`${pairPath(sourceId)}/merge-preview?${params}`, {
            signal,
        });
        if (!isRecord(result)) throw invalid();

        const offers = result.offers;
        const referencesRecord = result.references;
        if (!isRecord(offers) || !Array.isArray(offers.combinations) || !isRecord(referencesRecord))
            throw invalid();

        const source = readMaterial(result.source);
        const target = readMaterial(result.target);
        const revision = readText(result, 'revision');
        const skuToRetain = result.skuToRetain;
        if (source.id !== sourceId || target.id !== targetId || !/^[a-f0-9]{64}$/.test(revision))
            throw invalid();

        if (skuToRetain !== null && typeof skuToRetain !== 'string') throw invalid();

        const references = Object.fromEntries(
            referenceKeys.map((key) => [key, count(referencesRecord[key])]),
        );
        const affectedReferences = count(result.affectedReferences);
        if (
            Object.values(references).reduce((total, value) => total + value, 0) !==
            affectedReferences
        )
            throw invalid();

        return {
            source,
            target,
            revision,
            skuToRetain,
            offers: {
                moved: count(offers.moved),
                combined: count(offers.combined),
                combinations: offers.combinations.map((value: unknown) => {
                    if (!isRecord(value)) throw invalid();

                    return {
                        supplierName: readText(value, 'supplierName'),
                        sourceStock: decimal(value, 'sourceStock'),
                        targetStock: decimal(value, 'targetStock'),
                        resultingStock: decimal(value, 'resultingStock'),
                    };
                }),
            },
            references,
            affectedReferences,
        } satisfies MaterialMergePreview;
    },
    async merge(
        sourceId: string,
        targetId: string,
        revision: string,
        reason: string,
        signal: AbortSignal,
    ) {
        const result = await apiClient.request(`${pairPath(sourceId)}/merge`, {
            method: 'POST',
            data: { targetId, expectedRevision: revision, reason },
            signal,
        });
        if (
            !isRecord(result) ||
            !Number.isSafeInteger(result.movedOffers) ||
            !Number.isSafeInteger(result.movedReferences) ||
            !Number.isSafeInteger(result.combinedOffers)
        )
            throw invalid();

        return {
            ...confirmMutation(result, successCodeMessages.MERGED_MATERIAL),
            movedOffers: count(result.movedOffers),
            movedReferences: count(result.movedReferences),
            combinedOffers: count(result.combinedOffers),
        };
    },
};

export const readMaterialMergeOption = (value: unknown) => {
    if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string')
        throw new ResponseContractError('El servidor devolvió un artículo incompleto.');

    if (
        typeof value.type !== 'string' ||
        typeof value.presentationId !== 'string' ||
        typeof value.unitMeasureId !== 'string' ||
        typeof value.presentation !== 'string' ||
        typeof value.unitMeasure !== 'string' ||
        typeof value.unitSymbol !== 'string'
    )
        throw new ResponseContractError('El servidor devolvió una especificación incompleta.');

    const base = nullableDecimal(value.base);
    const height = nullableDecimal(value.height);
    const dimensions = [base, height].some((size) => size !== null)
        ? `${base ?? '—'} × ${height ?? '—'} ${value.unitSymbol}`
        : value.unitMeasure;

    return {
        id: value.id,
        title: value.name,
        subtitle: `${value.type === 'CONSUMABLE' ? 'Consumible' : 'Material'} · ${value.presentation} · ${dimensions} · ID …${value.id.slice(-8)}`,
        data: {
            type: value.type,
            presentationId: value.presentationId,
            unitMeasureId: value.unitMeasureId,
            base,
            height,
        },
    };
};
