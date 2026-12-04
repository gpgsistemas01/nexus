import { mapMaterialOption } from '../../../../src/shared/utils/articleOptions.js';
import { PURCHASE_CONFIG } from '../../../../src/modules/purchases/purchaseConfig.js';
import { defineComponent, h } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { confirmAction } from '../../../../src/shared/ui/feedback.js';
import { apiClient } from '../../../../src/shared/http/apiClient.js';
import { mockHttpAdapter } from '../../../helpers/httpAdapter.js';
import { ids, pageOf, material } from '../../../fixtures/inventory.js';
import { purchase, purchaseItem } from '../../../fixtures/purchases.js';
import { normalizePurchaseDocument } from '../../../../src/modules/purchases/mappers/purchaseResponseMapper.js';
import { createPurchaseDetailDraft } from '../../../../src/modules/purchases/purchaseDetails.js';
import {
  createInitialPurchaseValues,
  emptyPurchaseFilters,
} from '../../../../src/modules/purchases/purchaseForm.js';
import { mapPurchaseFormToRequest } from '../../../../src/modules/purchases/mappers/purchaseRequestMapper.js';
import {
  calculatePurchaseTotals,
  calculatePurchaseCorrectionTotals,
} from '../../../../src/modules/purchases/purchaseCalculations.js';
import { purchaseService } from '../../../../src/modules/purchases/services/purchaseService.js';
import { purchaseLookupService } from '../../../../src/modules/purchases/services/purchaseLookupService.js';
import { usePurchaseEditor } from '../../../../src/modules/purchases/composables/usePurchaseEditor.js';
import { usePurchaseLineEntry } from '../../../../src/modules/purchases/composables/usePurchaseLineEntry.js';
import { useDocumentRead } from '../../../../src/shared/composables/useDocumentRead.js';
import { ApiError } from '../../../../src/shared/http/apiError.js';
import { usePurchaseCorrection } from '../../../../src/modules/purchases/composables/usePurchaseCorrection.js';
import type { PurchaseTarget } from '../../../../src/modules/purchases/purchase.js';

vi.mock('../../../../src/shared/ui/feedback.js', () => ({
  confirmAction: vi.fn().mockResolvedValue(true),
}));
const confirmation = {
  code: 'UPDATED_GOODS_RECEIPT',
  message: '¡Compra actualizada exitosamente!',
};
const original = apiClient.http.defaults.adapter;
afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(confirmAction).mockReset().mockResolvedValue(true);
  apiClient.http.defaults.adapter = original;
});

it('corregir conserva los otros detalles y excluye cancelados de la vista previa', () => {
  const receipt = document();
  const detail = receipt.details[0]!;
  receipt.details.push({
    ...detail,
    id: 'otro',
    quantity: 1,
    netPurchaseAmount: 20,
    grossPurchaseAmount: 23.2,
  });
  receipt.details.push({ ...detail, id: 'cancelado', status: 'CANCELED' });
  expect(
    calculatePurchaseCorrectionTotals(receipt, detail, { quantity: '1', costPerUnitType: '50' }),
  ).toEqual({ quantity: 2, net: 70, gross: 81.2 });
  expect(detail.quantity).toBe('2');
  expect(
    calculatePurchaseCorrectionTotals(receipt, detail, { quantity: '', costPerUnitType: '50' }),
  ).toBeNull();
});

it('recalcula toda la compra al corregir y excluye partidas canceladas sin mutar el documento', () => {
  const current = document();
  const first = current.details[0]!;
  current.details.push({ ...first, id: 'otra-activa' });
  current.details.push({
    ...first,
    id: 'cancelada',
    status: 'CANCELED',
    netPurchaseAmount: 9999,
    grossPurchaseAmount: 11598.84,
  });
  const original = structuredClone(current);

  expect(
    calculatePurchaseCorrectionTotals(current, first, { quantity: '1', costPerUnitType: '50' }),
  ).toEqual({ quantity: 3, net: 250, gross: 290 });
  expect(current).toEqual(original);
});

it('una corrección sin cambios no pide confirmación ni escribe; cancelar conserva la captura', async () => {
  const request = vi.spyOn(purchaseService, 'changeDetail').mockResolvedValue(confirmation);
  const saved = vi.fn();
  const { state } = harness(() =>
    usePurchaseCorrection({
      resource: 'materials',
      document: document(),
      detail: document().details[0]!,
      onSaved: saved,
      onDenied: vi.fn(),
    }),
  );
  await state.submit();
  expect(confirmAction).not.toHaveBeenCalled();
  expect(state.message.value).toContain('Debe modificar');
  state.update('quantity', '1');
  vi.mocked(confirmAction).mockResolvedValueOnce(false);
  await state.submit();
  expect(request).not.toHaveBeenCalled();
  expect(state.values.quantity).toBe('1');
  expect(saved).not.toHaveBeenCalled();
  await state.submit();
  expect(request).toHaveBeenCalledOnce();
  expect(saved).toHaveBeenCalledWith(confirmation);
});

it('corregir sólo el costo conserva la cantidad y envía el costo capturado', async () => {
  const doc = document();
  const detail = doc.details[0]!;
  const request = vi.spyOn(purchaseService, 'changeDetail').mockResolvedValue(confirmation);
  const { state } = harness(() =>
    usePurchaseCorrection({
      resource: 'materials',
      document: doc,
      detail,
      onSaved: vi.fn(),
      onDenied: vi.fn(),
    }),
  );
  state.update('costPerUnitType', '50');
  expect(state.totals.value).toEqual({ quantity: 2, net: 100, gross: 116 });

  await state.submit();

  expect(request).toHaveBeenCalledWith({
    resource: 'materials',
    documentId: doc.id,
    detailId: detail.id,
    change: { action: 'correct', quantity: 2, costPerUnitType: 50 },
    signal: expect.any(AbortSignal),
  });
});

const document = () => normalizePurchaseDocument(purchase, 'materials');
const signal = () => new AbortController().signal;
it.each([
  ['suppliers', 'materials', true, '/api/warehouse/suppliers'],
  ['suppliers', 'materials', false, '/api/warehouse/suppliers'],
  ['persons', 'consumables', false, '/api/admin/persons'],
  ['items', 'consumables', false, '/api/warehouse/consumables'],
] as const)(
  'la consulta %s de %s conserva filtros, página y señal con captura=%s',
  async (kind, resource, capture, endpoint) => {
    const requestSignal = signal();
    apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
      const url = new URL(config.url!, 'http://test');
      expect(url.pathname).toBe(endpoint);
      expect(url.searchParams.get('search')).toBe('Acero & onlyActive=false + 50% / #á');
      expect(url.searchParams.get('start')).toBe('20');
      expect(url.searchParams.get('length')).toBe('20');
      expect(url.searchParams.get('onlyActive')).toBe(
        kind === 'suppliers' && capture ? 'true' : null,
      );
      expect(url.searchParams.get('supplierId')).toBeNull();
      expect(url.searchParams.get('catalog')).toBe(kind === 'items' ? 'true' : null);
      expect(url.searchParams.get('department')).toBe(
        kind === 'persons' ? 'ALMACÉN Y PROVEDURÍA' : null,
      );
      expect(url.searchParams.get('strictDepartmentFilter')).toBe(
        kind === 'persons' ? 'true' : null,
      );
      expect(config.signal).toBe(requestSignal);
      return {
        data: pageOf(kind === 'items' ? [{ ...purchaseItem.material, type: 'CONSUMABLE' }] : []),
      };
    });
    const result = await purchaseLookupService.list(
      {
        kind,
        resource,
        search: 'Acero & onlyActive=false + 50% / #á',
        page: 2,
        ...(kind === 'suppliers' ? { capture } : {}),
      },
      requestSignal,
    );
    if (kind === 'items') {
      expect(result.data).toEqual([expect.objectContaining({ id: purchaseItem.material.id })]);
    } else {
      expect(result.data).toEqual([]);
    }
  },
);
const query = {
  ...emptyPurchaseFilters(),
  page: 2,
  length: 10,
  search: 'COM',
  orderColumn: 0,
  direction: 'desc' as const,
};
const harness = <T>(setup: () => T) => {
  let state!: T;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = setup();
        return () => h('div');
      },
    }),
  );
  return { state, wrapper };
};
const editor = (target: PurchaseTarget = { action: 'create' }) => {
  const saved = vi.fn();
  const request = vi.spyOn(purchaseService, 'save').mockResolvedValue(confirmation);
  const { state, wrapper } = harness(() =>
    usePurchaseEditor({
      resource: 'materials',
      target,
      has: () => false,
      onSaved: saved,
      onDenied: vi.fn(),
    }),
  );
  return { state, wrapper, request, saved };
};

it.each(['materials', 'consumables'] as const)(
  'agregar PIEZA en %s rechaza fracciones y conserva el costo decimal',
  async (resource) => {
    vi.spyOn(purchaseLookupService, 'list').mockResolvedValue(pageOf([]));
    const added = vi.fn();
    const { state, wrapper } = harness(() =>
      usePurchaseLineEntry({
        resource,
        canRead: true,
        isDisabled: () => false,
        onAdded: added,
      }),
    );
    state.selectCreatedItem(
      mapMaterialOption(
        {
          ...purchaseItem,
          material: {
            ...purchaseItem.material,
            type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE',
            base: null,
            height: null,
            presentation: { ...purchaseItem.material.presentation, name: 'PIEZA' },
          },
        },
        PURCHASE_CONFIG[resource].type,
      ),
    );
    state.update('quantity', '1.5');
    state.update('costPerUnitType', '1.25');
    await state.add();
    expect(added).not.toHaveBeenCalled();
    expect(state.errors.value.quantity).toMatch(/enteras/);
    expect(state.values.quantity).toBe('1.5');
    state.update('quantity', '2');
    await state.add();
    expect(added).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: 2, costPerUnitType: 1.25, convertedQuantity: 2 }),
    );
    wrapper.unmount();
  },
);

it('corregir PIEZA conserva la fracción capturada y exige un entero antes de confirmar', async () => {
  const doc = document();
  doc.details[0]!.presentation = 'PIEZA';
  const request = vi.spyOn(purchaseService, 'changeDetail').mockResolvedValue(confirmation);
  const { state, wrapper } = harness(() =>
    usePurchaseCorrection({
      resource: 'materials',
      document: doc,
      detail: doc.details[0]!,
      onSaved: vi.fn(),
      onDenied: vi.fn(),
    }),
  );
  state.update('quantity', '1.5');
  await state.submit();
  expect(state.errors.value.quantity).toMatch(/enteras/);
  expect(state.values.quantity).toBe('1.5');
  expect(request).not.toHaveBeenCalled();
  expect(confirmAction).not.toHaveBeenCalled();
  state.update('quantity', '3');
  await state.submit();
  expect(state.errors.value.quantity).toMatch(/no exceder/);
  expect(request).not.toHaveBeenCalled();
  state.update('quantity', '1');
  await state.submit();
  expect(request).toHaveBeenCalledOnce();
  wrapper.unmount();
});

describe('compras Vue: contratos y captura (DP-VUE-COM-001)', () => {
  it.each([
    ['Confirmada', ['ACTIVE', 'CANCELED'], { quantity: 2, net: 200, gross: 232 }],
    ['Cancelada', ['CANCELED', 'CANCELED'], { quantity: 4, net: 400, gross: 464 }],
  ] as const)(
    'conserva los totales correspondientes al consultar una compra %s',
    (status, statuses, expected) => {
      const receipt = document();
      receipt.status = status;
      receipt.details = statuses.map((state, index) => ({
        ...receipt.details[0]!,
        id: `detalle-${index}`,
        status: state,
      }));
      const { state, wrapper } = editor({ action: 'view', document: receipt });
      expect(state.totals.value).toEqual(expected);
      expect(state.isReadOnly).toBe(true);
      wrapper.unmount();
    },
  );
  it.each(['materials', 'consumables'] as const)(
    'lista %s con su contexto y filtros; no necesita versión',
    async (resource) => {
      apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
        const url = new URL(config.url!, 'http://test');
        expect(url.pathname).toBe(`/api/warehouse/goods-receipts/${resource}`);
        expect(url.searchParams.get('start')).toBe('10');
        expect(url.searchParams.get('search')).toBe('COM');
        return {
          data: pageOf([
            { ...purchase, type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE' },
          ]),
        };
      });
      expect((await purchaseService.list(resource, query, signal())).data[0]?.referenceNumber).toBe(
        'COM-001',
      );
    },
  );
  it.each([
    { type: 'CONSUMABLE' },
    { observations: undefined },
    { details: [purchase.details[0], purchase.details[0]] },
    { totalQuantity: 'NaN' },
    { receptionDate: 'inválida' },
  ])('rechaza una consulta incoherente %j', (changes) => {
    expect(() => normalizePurchaseDocument({ ...purchase, ...changes }, 'materials')).toThrow();
  });
  it('la edición conserva proveedor y hora de México; omite detalles guardados y valores derivados', () => {
    const values = createInitialPurchaseValues(document());
    expect(values.receptionDate).toBe('2026-10-22T12:30');
    values.supplierId = 'otro';
    const payload = mapPurchaseFormToRequest(values, document());
    expect(payload).toMatchObject({
      supplierId: ids.supplier,
      receptionDate: purchase.receptionDate,
      observations: purchase.observations,
    });
    expect(payload).not.toHaveProperty('details');
    expect(payload).not.toHaveProperty('expectedVersion');
    values.details = [
      createPurchaseDetailDraft(mapMaterialOption(purchaseItem, 'MATERIAL'), 3, 100),
    ];
    values.details.push(document().details[0]!);
    expect(mapPurchaseFormToRequest(values, document()).details).toEqual([
      { materialId: ids.material, quantity: 3, costPerUnitType: 100 },
    ]);
    expect(
      calculatePurchaseTotals([
        ...document().details,
        { ...values.details[0]!, status: 'CANCELED' },
      ]),
    ).toEqual({ quantity: 2, net: 200, gross: 232 });
    values.isInvoiced = false;
    expect(mapPurchaseFormToRequest(values)).not.toHaveProperty('invoice');
  });
  it('abrir y perder foco sin captura no publica errores; enviar valida sin escribir', async () => {
    const { state, request } = editor();
    await flushPromises();
    await state.blur('supplierId');
    expect(state.errors.value).toEqual({});
    await state.submit();
    expect(state.errors.value.supplierId).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
  });
  it('editar no requiere nuevos detalles; un fallo conserva captura y sólo reenvía explícitamente', async () => {
    const { state, request, saved } = editor({ action: 'edit', document: document() });
    request.mockRejectedValueOnce(new Error('Sin conexión'));
    state.update('observations', ' Mi captura ');
    await state.submit();
    expect(request).toHaveBeenCalledTimes(1);
    expect(saved).not.toHaveBeenCalled();
    expect(state.values.observations).toBe(' Mi captura ');
    await state.submit();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1]![0].payload).not.toHaveProperty('details');
    expect(saved).toHaveBeenCalledOnce();
  });
  it('cambiar proveedor limpia los detalles nuevos y receptor; la consulta no escribe', async () => {
    const { state } = editor();
    state.update('supplierId', ids.supplier);
    state.update('receivedById', purchase.receivedById);
    state.addDetail(createPurchaseDetailDraft(mapMaterialOption(purchaseItem, 'MATERIAL'), 2, 100));
    state.update('supplierId', 'otro');
    expect(state.values.details).toEqual([]);
    expect(state.values.receivedById).toBe('');
    const view = editor({ action: 'view', document: document() });
    await view.state.submit();
    expect(view.request).not.toHaveBeenCalled();
  });
  it.each(['2026-02-30T12:00', '2026-13-01T12:00', ''])(
    'fecha de captura inválida %s no se normaliza a otra fecha aceptada',
    async (value) => {
      const { state, request } = editor({ action: 'edit', document: document() });
      state.update('receptionDate', value);
      await state.submit();
      expect(state.errors.value.receptionDate).toBeTruthy();
      expect(request).not.toHaveBeenCalled();
    },
  );
  it('corregir admite una cantidad positiva menor a uno y sólo envía cantidad/costo', async () => {
    const request = vi.spyOn(purchaseService, 'changeDetail').mockResolvedValue(confirmation);
    const { state } = harness(() =>
      usePurchaseCorrection({
        resource: 'materials',
        document: document(),
        detail: document().details[0]!,
        onSaved: vi.fn(),
        onDenied: vi.fn(),
      }),
    );
    state.update('quantity', '0');
    await state.submit();
    expect(request).not.toHaveBeenCalled();
    state.update('quantity', '0.5');
    await state.submit();
    expect(request).toHaveBeenCalledWith({
      resource: 'materials',
      documentId: purchase.id,
      detailId: purchase.details[0]!.id,
      change: { action: 'correct', quantity: 0.5, costPerUnitType: 100 },
      signal: expect.any(AbortSignal),
    });
  });
  it('agregar detalle rechaza cantidad cero y selecciona altas recientes aunque no estén en la página', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const lookup = vi.spyOn(purchaseLookupService, 'list').mockResolvedValue(pageOf([]));
    const added = vi.fn();
    const { state, wrapper } = harness(() =>
      usePurchaseLineEntry({
        resource: 'materials',
        canRead: true,
        isDisabled: () => false,
        onAdded: added,
      }),
    );
    state.selectCreatedItem(mapMaterialOption(purchaseItem, 'MATERIAL'));
    await flushPromises();
    expect(lookup).toHaveBeenCalledTimes(1);
    state.update('quantity', '0');
    state.update('costPerUnitType', '100');
    await state.add();
    expect(added).not.toHaveBeenCalled();
    state.update('quantity', '2');
    await state.add();
    expect(added).toHaveBeenCalledWith(
      expect.objectContaining({
        materialId: ids.material,
        convertedQuantity: 200,
        netPurchaseAmount: 200,
        grossPurchaseAmount: 232,
        isNew: true,
      }),
    );
    expect(state.values.materialId).toBe('');
    wrapper.unmount();
    await state.add();
    expect(added).toHaveBeenCalledTimes(1);
  });
  it('cerrar invalida consultas tardías y cancela transporte', async () => {
    let resolve!: (value: ReturnType<typeof document>) => void;
    const request = vi.spyOn(purchaseService, 'get').mockImplementation(
      () =>
        new Promise((finish) => {
          resolve = finish;
        }),
    );
    const { state, wrapper } = harness(() =>
      useDocumentRead({
        request: (id, signal) => purchaseService.get('materials', id, signal),
        onError: vi.fn(),
        errorMessage: 'No se pudo abrir la compra.',
      }),
    );
    const pending = state.load(purchase.id);
    wrapper.unmount();
    expect(request.mock.calls[0]![2].aborted).toBe(true);
    resolve(document());
    await pending;
    expect(state.document.value).toBeUndefined();
  });
  it.each([
    [404, false],
    [403, false],
    [503, true],
    [0, true],
  ])('la lectura HTTP %s permite reintentar: %s', async (status, canRetry) => {
    const cause = new ApiError('No se pudo abrir la compra.', status);
    const onError = vi.fn();
    const { state } = harness(() =>
      useDocumentRead({
        request: () => Promise.reject(cause),
        onError,
        errorMessage: 'Error de lectura',
      }),
    );
    await state.load(purchase.id);
    expect(state.readError.value).toBe(cause.message);
    expect(state.canRetry.value).toBe(canRetry);
    expect(onError).toHaveBeenCalledWith(cause);
    state.close();
    expect(state.readError.value).toBe('');
    expect(state.canRetry.value).toBe(false);
  });
  it.each(['filtered', 'current-month', 'specific-month'] as const)(
    'exportar %s no hereda límites ni borradores ajenos al alcance',
    async (mode) => {
      apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
        const url = new URL(config.url!, 'http://test');
        expect(url.pathname).toBe('/api/warehouse/reports/goods-receipts/materials/excel');
        expect(url.searchParams.has('length')).toBe(false);
        expect(url.searchParams.has('start')).toBe(false);
        expect(url.searchParams.has('search')).toBe(mode === 'filtered');
        return {
          data: new Blob(['test'], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
        };
      });
      await purchaseService.export('materials', query, { mode, month: '2026-09' }, signal());
    },
  );
});

it('selector de compras admite identidades sin oferta, inventario sin type y rechaza un tipo ajeno', () => {
  expect(mapMaterialOption({ material: purchaseItem.material }, 'MATERIAL').id).toBe(ids.material);
  expect(mapMaterialOption(material, 'MATERIAL').id).toBe(ids.material);
  expect(() =>
    mapMaterialOption(
      { ...material, material: { ...material.material, type: 'CONSUMABLE' } },
      'MATERIAL',
    ),
  ).toThrow();
});

it('costo capturado total conserva el modo, divide por compra y se envía sin totales derivados', () => {
  const item = mapMaterialOption(purchaseItem, 'MATERIAL');
  const detail = createPurchaseDetailDraft(item, 10, 500, true);
  expect(detail).toMatchObject({
    costIsTotal: true,
    conversionUnitCost: 50,
    netPurchaseAmount: 500,
    grossPurchaseAmount: 580,
  });
  const values = { ...createInitialPurchaseValues(), details: [detail] };
  const payload = mapPurchaseFormToRequest(values);
  expect(payload.details).toEqual([
    { materialId: detail.materialId, quantity: 10, costPerUnitType: 500, costIsTotal: true },
  ]);
});

it('la consulta conserva el modo total y rechaza un modo ambiguo recibido de la API', () => {
  const data = {
    ...purchase,
    details: purchase.details.map((detail) => ({ ...detail, costIsTotal: true })),
  };
  expect(normalizePurchaseDocument(data, 'materials').details[0]?.costIsTotal).toBe(true);
  expect(() =>
    normalizePurchaseDocument(
      { ...data, details: data.details.map((detail) => ({ ...detail, costIsTotal: 'false' })) },
      'materials',
    ),
  ).toThrow();
});

it.each(['KILOGRAMOS', 'METRO LINEAL'])(
  'compra %s fraccionario con costo total automático',
  async (name) => {
    vi.spyOn(purchaseLookupService, 'list').mockResolvedValue(pageOf([]));
    const added = vi.fn();
    const { state, wrapper } = harness(() =>
      usePurchaseLineEntry({
        resource: 'consumables',
        canRead: true,
        isDisabled: () => false,
        onAdded: added,
      }),
    );
    state.selectCreatedItem(
      mapMaterialOption(
        {
          ...purchaseItem,
          material: {
            ...purchaseItem.material,
            type: 'CONSUMABLE',
            base: 1,
            height: 1,
            presentation: { ...purchaseItem.material.presentation, name },
          },
        },
        'CONSUMABLE',
      ),
    );
    expect(state.costIsTotal.value).toBe(true);
    state.costIsTotal.value = false;
    expect(state.costIsTotal.value).toBe(true);
    state.update('quantity', '0.75');
    state.update('costPerUnitType', '150');
    await state.add();
    expect(added).toHaveBeenCalledWith(
      expect.objectContaining({
        quantity: 0.75,
        convertedQuantity: 0.75,
        costIsTotal: true,
        conversionUnitCost: 200,
        netPurchaseAmount: 150,
        grossPurchaseAmount: 174,
      }),
    );
    wrapper.unmount();
  },
);

it('muestra la partida histórica aunque cambien el nombre y las medidas del catálogo', () => {
  const source = structuredClone(purchase);
  source.details[0]!.materialName = 'Nombre histórico';
  const row = source.details[0]!;
  Object.assign(row, { materialSpecification: { ...row.material, base: '2', height: '3' } });
  Object.assign(row.material, {
    name: 'Nombre vigente',
    type: 'CONSUMABLE',
    base: '4',
    height: '5',
  });
  expect(normalizePurchaseDocument(source, 'materials').details[0]).toMatchObject({
    name: 'Nombre histórico',
    base: '2',
    height: '3',
  });
  expect(source.details[0]!.materialName).toBe('Nombre histórico');
});
