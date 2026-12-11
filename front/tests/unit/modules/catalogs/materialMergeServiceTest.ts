import { afterEach, expect, it } from 'vitest';
import { apiClient } from '../../../../src/shared/http/apiClient.js';
import { ApiError } from '../../../../src/shared/http/apiError.js';
import { materialMergeService } from '../../../../src/modules/catalogs/services/materialMergeService.js';
import { mockHttpAdapter } from '../../../helpers/httpAdapter.js';

const sourceId = '11111111-1111-4111-8111-111111111111';
const targetId = '22222222-2222-4222-8222-222222222222';
const revision = 'a'.repeat(64);
const material = (id: string, name: string) => ({
  id,
  version: 3,
  name,
  sku: null,
  type: 'MATERIAL',
  base: '2',
  height: '3',
  presentation: { name: 'ROLLO' },
  unitMeasure: { name: 'METRO', symbol: 'm' },
});
const original = apiClient.http.defaults.adapter;
afterEach(() => {
  apiClient.http.defaults.adapter = original;
});

it('lee vista previa completa y confirma con la misma revisión y motivo', async () => {
  apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
    const url = new URL(config.url!, 'http://front.test');
    if (config.method === 'get') {
      expect(url.pathname).toBe(`/api/admin/catalogs/materials/${sourceId}/merge-preview`);
      expect(url.searchParams.get('targetId')).toBe(targetId);
      return {
        data: {
          source: material(sourceId, 'Artículo origen'),
          target: material(targetId, 'Artículo destino'),
          revision,
          skuToRetain: null,
          offers: {
            moved: 1,
            combined: 1,
            combinations: [
              {
                supplierName: 'Proveedor',
                sourceStock: '2',
                targetStock: '5',
                resultingStock: '7',
              },
            ],
          },
          references: {
            goodsReceiptDetails: 1,
            goodsIssueDetails: 0,
            movementDetails: 0,
            stockAdjustmentDetails: 0,
            goodsReceiptDetailChanges: 0,
            goodsIssueReturns: 0,
            wasteRolls: 0,
          },
          affectedReferences: 1,
        },
      };
    }

    expect(config.method).toBe('post');
    expect(url.pathname).toBe(`/api/admin/catalogs/materials/${sourceId}/merge`);
    expect(JSON.parse(config.data)).toEqual({
      targetId,
      expectedRevision: revision,
      reason: 'Unificación manual',
    });
    return {
      data: {
        code: 'MERGED_MATERIAL',
        movedOffers: 2,
        movedReferences: 1,
        combinedOffers: 1,
      },
    };
  });

  const preview = await materialMergeService.preview(
    sourceId,
    targetId,
    new AbortController().signal,
  );
  expect(preview).toMatchObject({
    source: { id: sourceId, name: 'Artículo origen' },
    target: { id: targetId, name: 'Artículo destino' },
    offers: { moved: 1, combined: 1, combinations: [{ resultingStock: '7' }] },
    affectedReferences: 1,
  });
  await expect(
    materialMergeService.merge(
      sourceId,
      targetId,
      revision,
      'Unificación manual',
      new AbortController().signal,
    ),
  ).resolves.toMatchObject({
    message: 'Artículos unificados.',
    movedOffers: 2,
    movedReferences: 1,
    combinedOffers: 1,
  });
});

it('rechaza una vista previa sin todas las referencias antes de presentarla', async () => {
  apiClient.http.defaults.adapter = mockHttpAdapter(() => ({
    data: {
      source: material(sourceId, 'Artículo origen'),
      target: material(targetId, 'Artículo destino'),
      revision,
      offers: { moved: 0, combined: 0, combinations: [] },
      references: {},
      affectedReferences: 0,
    },
  }));

  await expect(
    materialMergeService.preview(sourceId, targetId, new AbortController().signal),
  ).rejects.toThrow('vista previa incompleta');
});

it('propaga conflicto del servidor para exigir una nueva vista previa', async () => {
  apiClient.http.defaults.adapter = mockHttpAdapter(() => ({
    status: 409,
    data: { code: 'MATERIAL_MERGE_CONFLICT' },
  }));

  await expect(
    materialMergeService.merge(
      sourceId,
      targetId,
      revision,
      'Unificación manual',
      new AbortController().signal,
    ),
  ).rejects.toBeInstanceOf(ApiError);
});
