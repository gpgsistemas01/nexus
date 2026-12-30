import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { apiClient } from '../../../../src/shared/http/apiClient.js';
import { mockHttpAdapter } from '../../../helpers/httpAdapter.js';
import { mountComposable } from '../../../helpers/mountComposable.js';
import { issueFor, issue, issueDetailId, issueId } from '../../../fixtures/issues.js';
import { material, ids, pageOf, waste } from '../../../fixtures/inventory.js';
import { issueService } from '../../../../src/modules/issues/services/issueService.js';
import { issueLookupService } from '../../../../src/modules/issues/services/issueLookupService.js';
import {
  normalizeIssueDocument,
  mapIssueItemOption,
} from '../../../../src/modules/issues/mappers/issueResponseMapper.js';
import {
  createIssueValidationSchema,
  createInitialIssueValues,
  emptyIssueFilters,
} from '../../../../src/modules/issues/issueForm.js';
import { mapIssueFormToRequest } from '../../../../src/modules/issues/mappers/issueRequestMapper.js';
import {
  createIssueDetailDraft,
  addIssueDetail,
  getIssueDetailAmounts,
  getIssueTotals,
} from '../../../../src/modules/issues/issueDetails.js';
import {
  resolveIssueEditMode,
  canSupplyIssue,
  canReturnIssue,
  getIssueDetailDeliveryState,
} from '../../../../src/modules/issues/issueRules.js';
import { initialRecordQuery } from '../../../../src/shared/list.js';
import { useIssueEditor } from '../../../../src/modules/issues/composables/useIssueEditor.js';
import { useIssueReturn } from '../../../../src/modules/issues/composables/useIssueReturn.js';
import { useIssueActions } from '../../../../src/modules/issues/composables/useIssueActions.js';
import { useIssueLineEntry } from '../../../../src/modules/issues/composables/useIssueLineEntry.js';

vi.mock('../../../../src/shared/ui/feedback.js', () => ({ showSuccess: vi.fn() }));

const signal = () => new AbortController().signal;
const document = () => normalizeIssueDocument(issue, 'materials');
const confirmation = { code: 'UPDATED_GOODS_ISSUE', message: 'Guardado' };
const originalAdapter = apiClient.http.defaults.adapter;
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  apiClient.http.defaults.adapter = originalAdapter;
});

it('refresca el stock de la búsqueda abierta sin solapar consultas ni borrar la captura', async () => {
  vi.useFakeTimers();
  const visibility = vi
    .spyOn(globalThis.document, 'visibilityState', 'get')
    .mockReturnValue('visible');
  const offer = (stock: string) =>
    mapIssueItemOption({ ...material, currentStock: stock }, 'materials', true);
  const request = vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([offer('10')]));
  const { value, wrapper } = mountComposable(() =>
    useIssueLineEntry({
      resource: 'materials',
      canRead: () => true,
      isDisabled: () => false,
      isWarehouse: () => true,
      onAdd: vi.fn(),
    }),
  );

  await vi.advanceTimersByTimeAsync(30_000);
  expect(request).not.toHaveBeenCalled();
  value.setMenuOpen(true);
  value.searchItems('Lona', true);
  await flushPromises();
  expect(value.items.items.value[0]?.subtitle).toBe('Stock: 10 rollos');
  value.update('itemId', offer('10').id);
  value.update('quantity', '2');

  await vi.advanceTimersByTimeAsync(29_999);
  expect(request).toHaveBeenCalledTimes(1);
  let finish!: (result: ReturnType<typeof pageOf<ReturnType<typeof offer>>>) => void;
  request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  await vi.advanceTimersByTimeAsync(1);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(request).toHaveBeenCalledTimes(2);
  finish(pageOf([offer('7')]));
  await flushPromises();
  expect(value.items.items.value[0]?.subtitle).toBe('Stock: 7 rollos');
  expect(value.values).toMatchObject({ itemId: offer('7').id, quantity: '2' });

  value.setMenuOpen(false);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(request).toHaveBeenCalledTimes(2);
  value.setMenuOpen(true);
  value.searchItems('Lona', true);
  await flushPromises();
  expect(request).toHaveBeenCalledTimes(3);
  visibility.mockReturnValue('hidden');
  await vi.advanceTimersByTimeAsync(30_000);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls.map(([query]) => [query.search, query.page])).toEqual([
    ['Lona', 1],
    ['Lona', 1],
    ['Lona', 1],
  ]);
  wrapper.unmount();
  visibility.mockReturnValue('visible');
  globalThis.document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(30_000);
  expect(request).toHaveBeenCalledTimes(3);
});

it.each(['materials', 'consumables', 'wastes'] as const)(
  'solicitar, surtir y devolver PIEZA en %s rechaza fracciones sin escribir',
  async (resource) => {
    vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
    const doc = normalizeIssueDocument(issueFor(resource), resource);
    doc.details[0]!.presentation = 'PIEZA';
    const item = mapIssueItemOption(
      resource === 'wastes'
        ? {
            ...waste,
            presentation: { id: ids.presentation, name: 'PIEZA' },
          }
        : {
            ...material,
            material: {
              ...material.material,
              type: resource === 'materials' ? 'MATERIAL' : 'CONSUMABLE',
              presentation: { ...material.material.presentation, name: 'PIEZA' },
            },
          },
      resource,
    );
    const added = vi.fn();
    const entry = mountComposable(() =>
      useIssueLineEntry({
        resource,
        isDisabled: () => false,
        canRead: () => true,
        isWarehouse: () => false,
        onAdd: added,
      }),
    );
    entry.value.selected.value = item;
    entry.value.update('itemId', item.id);
    entry.value.update('quantity', '1.5');
    await entry.value.add();
    expect(added).not.toHaveBeenCalled();
    expect(entry.value.errors.value.quantity).toMatch(/enteras/);
    entry.value.update('quantity', '2');
    await entry.value.add();
    expect(added).toHaveBeenCalledWith(expect.objectContaining({ quantity: 2 }));
    entry.wrapper.unmount();

    const save = vi.spyOn(issueService, 'save').mockResolvedValue(confirmation);
    const supply = mountComposable(() =>
      useIssueEditor({
        resource,
        target: { mode: 'supply', document: doc },
        has: () => true,
        onSaved: vi.fn(),
        onDenied: vi.fn(),
      }),
    );
    supply.value.updateDetailSupply(issueDetailId, {
      isSupplied: true,
      quantityToSupply: '0.5',
      projectConvertedQuantity: '2.5',
    });
    await supply.value.submit();
    expect(save).not.toHaveBeenCalled();
    expect(supply.value.errors.value.details).toMatch(/enteras/);
    supply.value.updateDetailSupply(issueDetailId, { quantityToSupply: '1' });
    await supply.value.submit();
    expect(save).toHaveBeenCalledOnce();
    supply.wrapper.unmount();

    const send = vi.spyOn(issueService, 'returnDetail').mockResolvedValue(confirmation);
    const returning = mountComposable(() =>
      useIssueReturn({
        resource,
        document: doc,
        detail: { ...doc.details[0]!, suppliedQuantity: 2 },
        onSaved: vi.fn(),
        onDenied: vi.fn(),
      }),
    );
    returning.value.update('returnQuantity', '0.5');
    await returning.value.submit();
    expect(send).not.toHaveBeenCalled();
    expect(returning.value.errors.value.returnQuantity).toMatch(/enteras/);
    expect(returning.value.values.returnQuantity).toBe('0.5');
    returning.value.update('returnQuantity', '1');
    await returning.value.submit();
    expect(send).toHaveBeenCalledOnce();
    returning.wrapper.unmount();
  },
);

it.each([false, true])(
  'devolver refresca la salida y conserva el modal con sólo consulta=%s',
  async (isCanceled) => {
    const initial = { ...document(), fulfillmentStatus: 'Surtido' };
    const updated = {
      ...initial,
      fulfillmentStatus: isCanceled ? 'Cancelado' : 'Surtido',
      status: isCanceled ? 'Cancelada' : 'Aprobada',
      details: initial.details.map((row) => ({
        ...row,
        suppliedQuantity: 2,
        returnedQuantity: isCanceled ? 2 : 1,
        isCanceled,
      })),
    };
    const get = vi
      .spyOn(issueService, 'get')
      .mockResolvedValueOnce(initial)
      .mockResolvedValue(updated);
    const reload = vi.fn();
    const { value, wrapper } = mountComposable(() =>
      useIssueActions({
        resource: 'materials',
        canManage: () => true,
        canSupply: () => true,
        canRead: () => true,
        reload,
        onError: vi.fn(),
      }),
    );
    await value.open(initial, 'return');
    await value.handleDetailSaved(confirmation);
    expect(value.editor.value?.mode).toBe(isCanceled ? 'view' : 'return');
    expect(value.editor.value?.document).toEqual(updated);
    expect(get).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledOnce();
    wrapper.unmount();
  },
);

it('una devolución confirmada con lectura fallida no deja saldos viejos y permite recuperar sólo la consulta', async () => {
  const initial = { ...document(), fulfillmentStatus: 'Surtido' };
  const updated = { ...initial, fulfillmentStatus: 'Cancelado', status: 'Cancelada' };
  vi.spyOn(issueService, 'get')
    .mockResolvedValueOnce(initial)
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValue(updated);
  const reload = vi.fn();
  const { value, wrapper } = mountComposable(() =>
    useIssueActions({
      resource: 'materials',
      canManage: () => true,
      canSupply: () => true,
      canRead: () => true,
      reload,
      onError: vi.fn(),
    }),
  );
  await value.open(initial, 'return');
  await value.handleDetailSaved(confirmation);
  expect(value.editor.value).toBeNull();
  expect(value.readError.value).toBe('Sin conexión');
  await value.retry();
  expect(value.editor.value?.mode).toBe('view');
  expect(value.editor.value?.document).toEqual(updated);
  expect(reload).toHaveBeenCalledOnce();
  wrapper.unmount();
});
describe('salidas Vue: contratos y modos', () => {
  it.each(['materials', 'consumables'] as const)(
    'una cantidad surtida nula de %s representa cero y permite consultar la salida',
    (resource) => {
      const source = issueFor(resource);
      expect(source.details[0]!.suppliedQuantity).toBeNull();
      expect(normalizeIssueDocument(source, resource).details[0]).toMatchObject({
        suppliedQuantity: 0,
        isOriginallySupplied: false,
      });
    },
  );
  it.each([
    ['materials', 'ROLLO', '1', 'Stock: 1 rollo'],
    ['materials', 'ROLLO', '0', 'Stock: 0 rollos'],
    ['materials', 'METRO LINEAL', '12.5', 'Stock: 12.5 m lineales'],
    ['consumables', 'PIEZA', 15, 'Stock: 15 piezas'],
    ['consumables', 'KILOGRAMOS', '3.25', 'Stock: 3.25 kg'],
    ['wastes', 'ROLLO', '2', 'Stock: 2 rollos'],
    ['wastes', 'RETAL', 0.75, 'Stock: 0.75'],
    ['wastes', 'ROLLO', null, undefined],
    ['materials', 'ROLLO', '', undefined],
  ] as const)('muestra el stock de %s por %s (%s)', (resource, name, currentStock, subtitle) => {
    const presentation = { name };
    const row =
      resource === 'wastes'
        ? { ...waste, presentation, currentStock }
        : { ...material, material: { ...material.material, presentation }, currentStock };
    const option = mapIssueItemOption(row, resource, true);
    expect(option.subtitle).toBe(subtitle);
    if (resource === 'consumables') expect(option.title).not.toContain('Proveedor:');
    else expect(option.title).toContain('Proveedor: Proveedor Central');
    expect(mapIssueItemOption(row, resource).subtitle).toBeUndefined();
  });

  it.each([undefined, '', 'no-es-un-numero', -1])(
    'una cantidad surtida inválida %s sigue rechazándose',
    (suppliedQuantity) => {
      const source = issueFor('materials');
      expect(() =>
        normalizeIssueDocument(
          {
            ...source,
            details: [{ ...source.details[0], suppliedQuantity }],
          },
          'materials',
        ),
      ).toThrow(/salida incompleta/);
    },
  );

  it('mermas mantiene el contrato de cantidad surtida obligatoria', () => {
    const source = issueFor('wastes');
    expect(normalizeIssueDocument(source, 'wastes').details[0]!.suppliedQuantity).toBe(0);
    expect(() =>
      normalizeIssueDocument(
        {
          ...source,
          details: [{ ...source.details[0], suppliedQuantity: null }],
        },
        'wastes',
      ),
    ).toThrow(/salida incompleta/);
  });

  it('la consulta de personas conserva los filtros múltiples y la señal de cancelación', async () => {
    const requestSignal = signal();
    apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
      const url = new URL(config.url!, 'http://test');
      expect(url.pathname).toBe('/api/admin/persons');
      expect(url.searchParams.get('search')).toBe('Ana');
      expect(url.searchParams.get('start')).toBe('20');
      expect(url.searchParams.get('length')).toBe('20');
      expect(url.searchParams.getAll('role')).toEqual(['Coordinador', 'Instalador']);
      expect(url.searchParams.get('department')).toBe('IMPRESIÓN');
      expect(url.searchParams.get('strictDepartmentFilter')).toBe('true');
      expect(url.searchParams.get('recommendForClientId')).toBe(issue.clientId);
      expect(config.signal).toBe(requestSignal);
      return {
        data: pageOf([
          { id: issue.advisorId, fullName: 'Ana', recommended: true },
          { id: issue.requesterId, fullName: 'Ana inactiva', recommended: true, isActive: false },
        ]),
      };
    });
    const result = await issueLookupService.list(
      {
        kind: 'persons',
        resource: 'materials',
        search: 'Ana',
        page: 2,
        filters: {
          role: ['Coordinador', 'Instalador'],
          department: 'IMPRESIÓN',
          strictDepartmentFilter: 'true',
          recommendForClientId: issue.clientId,
        },
      },
      requestSignal,
    );
    expect(result.data[0]).toMatchObject({
      title: 'Ana',
      subtitle: 'Recomendado · Vinculado al cliente',
    });
    expect(result.data[1]).toMatchObject({ title: 'Ana inactiva', isDisabled: true });
    expect(result.data[1]).not.toHaveProperty('subtitle');
  });
  it('solicita áreas de Salidas filtradas por el servidor para los selectores y filtros', async () => {
    apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
      const url = new URL(config.url!, 'http://test');
      expect(url.pathname).toBe('/api/admin/departments');
      expect(url.searchParams.get('context')).toBe('issues');
      expect(url.searchParams.get('search')).toBe('imp');
      return { data: pageOf([{ id: issue.departmentId, name: 'IMPRESIÓN' }]) };
    });
    const result = await issueLookupService.list(
      { kind: 'departments', resource: 'materials', search: 'imp', page: 1 },
      signal(),
    );
    expect(result.data.map(({ title }) => title)).toEqual(['IMPRESIÓN']);
  });
  it.each(['materials', 'consumables', 'wastes'] as const)(
    'lee y escribe %s con su contrato y código real',
    async (resource) => {
      const raw = issueFor(resource);
      apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
        const path =
          resource === 'wastes'
            ? '/api/warehouse/waste-issues'
            : `/api/warehouse/goods-issues/${resource}`;
        if (config.method === 'get') {
          expect(config.url).toBe(`${path}/${issueId}`);
          return { data: { [resource === 'wastes' ? 'wasteIssue' : 'goodsIssue']: raw } };
        }
        expect(config.url).toBe(path);
        return {
          data: { code: resource === 'wastes' ? 'CREATED_WASTE_ISSUE' : 'CREATED_GOODS_ISSUE' },
        };
      });
      const result = await issueService.get(resource, issueId, signal());
      expect(result.details[0]!.itemId).toBe(resource === 'wastes' ? ids.waste : ids.material);
      expect(result.requesterName).toBe(issue.requesterName);
      expect(
        (
          await issueService.save({
            resource,
            target: { mode: 'create' },
            payload: {},
            signal: signal(),
          })
        ).code,
      ).toMatch(/^CREATED_/);
    },
  );
  it.each(['materials', 'consumables', 'wastes'] as const)(
    'encabezado, surtido y devolución conservan endpoints y códigos de %s',
    async (resource) => {
      const calls: string[] = [];
      apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
        calls.push(config.url!);
        expect(config.method).toBe('patch');
        return {
          data: { code: resource === 'wastes' ? 'UPDATED_WASTE_ISSUE' : 'UPDATED_GOODS_ISSUE' },
        };
      });
      await issueService.save({
        resource,
        target: { mode: 'header', document: document() },
        payload: { observations: 'nota' },
        signal: signal(),
      });
      await issueService.save({
        resource,
        target: { mode: 'supply', document: document() },
        payload: { details: [] },
        signal: signal(),
      });
      await issueService.returnDetail({
        resource,
        documentId: issueId,
        detailId: issueDetailId,
        payload: { returnQuantity: 1 },
        signal: signal(),
      });
      const path =
        resource === 'wastes'
          ? '/api/warehouse/waste-issues'
          : `/api/warehouse/goods-issues/${resource}`;
      expect(calls).toEqual([
        `${path}/${issueId}/header`,
        `${path}/${issueId}/details`,
        `${path}/${issueId}/details/${issueDetailId}/returns`,
      ]);
    },
  );
  it('rechaza tipos cruzados, detalles duplicados y éxito de otro recurso', async () => {
    expect(() => normalizeIssueDocument(issue, 'consumables')).toThrow();
    expect(() =>
      normalizeIssueDocument(
        { ...issue, details: [issue.details[0], issue.details[0]] },
        'materials',
      ),
    ).toThrow();
    apiClient.http.defaults.adapter = mockHttpAdapter(() => ({
      data: { code: 'CREATED_WASTE_ISSUE' },
    }));
    await expect(
      issueService.save({
        resource: 'materials',
        target: { mode: 'create' },
        payload: {},
        signal: signal(),
      }),
    ).rejects.toThrow(/confirmar/);
  });
  it.each([
    ['Pendiente', 'edit', true, false],
    ['Surtido parcial', 'edit', true, true],
    ['Surtido', 'edit', false, true],
    ['Cancelado', 'view', false, false],
  ] as const)('estado %s selecciona %s', (fulfillmentStatus, mode, supply, returns) => {
    const row = { ...document(), fulfillmentStatus };
    expect(resolveIssueEditMode(row)).toBe(mode);
    expect(canSupplyIssue(row)).toBe(supply);
    expect(canReturnIssue(row)).toBe(returns);
  });
  it.each([
    ['Pendiente', 0, 2, ''],
    ['Surtido parcial', 1, 2, 'Surtido parcial'],
    ['Surtido', 2, 2, 'Surtido'],
  ] as const)(
    'el estado visual del detalle %s usa el estado de entrega correspondiente',
    (fulfillmentStatus, suppliedQuantity, quantity, expected) => {
      const detail = {
        ...document().details[0]!,
        fulfillmentStatus,
        suppliedQuantity,
        quantity,
      };

      expect(getIssueDetailDeliveryState(detail)).toBe(expected);
    },
  );
  it('la selección distingue proveedor y material; agrupa sólo el mismo par', () => {
    const option = mapIssueItemOption(material, 'materials');
    const line = createIssueDetailDraft(option, 2, 'materials');
    expect(line).toMatchObject({
      supplierId: ids.supplier,
      supplierName: 'Proveedor Central',
      name: 'Lona',
      itemId: ids.material,
      convertedQuantity: 200,
      maxUnitCost: 100,
    });
    const merged = addIssueDetail([line], { ...line, quantity: 3, convertedQuantity: 300 });
    expect(merged[0]).toMatchObject({ quantity: 5, convertedQuantity: 500 });
    expect(line.quantity).toBe(2);
    expect(
      addIssueDetail([{ ...line, quantity: 2.1 }], { ...line, quantity: 2.2 })[0]!.quantity,
    ).toBe(4.3);
    expect(addIssueDetail([line], { ...line, supplierId: 'another' })).toHaveLength(2);
  });
  it('valora la cantidad convertida y el surtido neto, y excluye partidas canceladas', () => {
    const line = document().details[0]!;
    const partial = { ...line, suppliedQuantity: 1.25, returnedQuantity: 0.5 };
    const fractional = {
      ...line,
      quantity: 0.75,
      convertedQuantity: 0.75,
      suppliedQuantity: 0.5,
      maxUnitCost: 25,
    };
    expect(getIssueDetailAmounts(partial)).toEqual({ requested: 20000, delivered: 7500 });
    expect(getIssueDetailAmounts(partial, true)).toEqual({ requested: 20000, delivered: null });
    expect(getIssueTotals([{ ...partial, isCanceled: true }], true)).toEqual({
      requested: 20000,
      delivered: null,
    });
    expect(getIssueTotals([partial, fractional, { ...line, isCanceled: true }])).toEqual({
      requested: 20018.75,
      delivered: 7512.5,
    });
    expect(getIssueTotals([{ ...partial, maxUnitCost: null }])).toEqual({
      requested: null,
      delivered: null,
    });
  });
  it.each(['materials', 'consumables'] as const)(
    'opciones de %s admiten inventario sin type y rechazan contradicciones explícitas',
    (resource) => {
      expect(mapIssueItemOption(material, resource).id).toBe(
        resource === 'materials' ? `${ids.material}:${ids.supplier}` : ids.material,
      );
      expect(() =>
        mapIssueItemOption(
          {
            ...material,
            material: {
              ...material.material,
              type: resource === 'materials' ? 'CONSUMABLE' : 'MATERIAL',
            },
          },
          resource,
        ),
      ).toThrow();
    },
  );
  it('redondea hacia abajo los importes de salida sin perder un centavo exacto', () => {
    const line = {
      ...document().details[0]!,
      quantity: 2,
      suppliedQuantity: 1,
      convertedQuantity: 1,
      maxUnitCost: 2.019,
    };
    expect(getIssueDetailAmounts(line)).toEqual({ requested: 2.01, delivered: 1 });
    expect(getIssueDetailAmounts({ ...line, maxUnitCost: 0.58 })).toEqual({
      requested: 0.58,
      delivered: 0.29,
    });
  });
  it('crea una partida general de consumible y aplica el monto neto del servidor', () => {
    const option = mapIssueItemOption(
      { material: material.material, currentStock: 11 },
      'consumables',
    );
    const line = createIssueDetailDraft(option, 2, 'consumables');
    const values = { ...createInitialIssueValues(document()), details: [line] };

    expect(mapIssueFormToRequest(values, 'consumables', 'create').details).toEqual([
      { materialId: ids.material, quantity: 2 },
    ]);
    expect(
      getIssueDetailAmounts({
        ...line,
        maxUnitCost: 10,
        suppliedQuantity: 1,
        deliveredAmount: 1500,
      }),
    ).toEqual({ requested: 2000, delivered: 1500 });
  });
  it('cada modo envía sólo campos de su operación y no saldos calculados', () => {
    const values = createInitialIssueValues(document());
    expect(values.requestDate).toBe('2026-10-22T12:30');
    expect(mapIssueFormToRequest(values, 'materials', 'edit')).toMatchObject({
      details: [{ materialId: ids.material, supplierId: ids.supplier, quantity: 2 }],
    });
    expect(mapIssueFormToRequest(values, 'materials', 'header')).not.toHaveProperty('details');
    values.details[0]!.isSupplied = true;
    values.details[0]!.projectConvertedQuantity = '180';
    values.details[0]!.quantityToSupply = '0.5';
    expect(mapIssueFormToRequest(values, 'materials', 'supply')).toEqual({
      details: [
        {
          id: issueDetailId,
          isSupplied: true,
          projectConvertedQuantity: 180,
          quantityToSupply: 0.5,
          expectedSuppliedQuantity: 0,
        },
      ],
    });
    values.details[0]!.isOriginallySupplied = true;
    expect(mapIssueFormToRequest(values, 'materials', 'supply')).toEqual({ details: [] });
  });
  it('listado y Excel conservan filtros aplicados sin paginar el reporte', async () => {
    apiClient.http.defaults.adapter = mockHttpAdapter((config) => {
      const url = new URL(config.url!, 'http://test');
      expect(url.searchParams.get('observationsSearch')).toBe('captura');
      expect(url.searchParams.get('clientId')).toBe(issue.clientId);
      if (url.pathname.endsWith('/excel')) {
        expect(url.searchParams.has('length')).toBe(false);
        return {
          data: new Blob(['test'], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          }),
        };
      }
      expect(url.searchParams.get('length')).toBe('10');
      return { data: pageOf([issue]) };
    });
    const query = {
      ...initialRecordQuery(),
      ...emptyIssueFilters(),
      observationsSearch: 'captura',
      clientId: issue.clientId,
    };
    await issueService.list('materials', query, signal());
    await issueService.export('materials', query, { mode: 'filtered', month: '' }, signal());
  });
});
describe('salidas Vue: captura y efectos', () => {
  it('surtido exige selección y cantidad de proyecto; un fallo conserva captura sin repetir', async () => {
    vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
    const save = vi
      .spyOn(issueService, 'save')
      .mockRejectedValueOnce(new Error('Stock insuficiente'))
      .mockResolvedValue(confirmation);
    const onSaved = vi.fn();
    const { value, wrapper } = mountComposable(() =>
      useIssueEditor({
        resource: 'materials',
        target: { mode: 'supply', document: document() },
        has: () => true,
        onSaved,
        onDenied: vi.fn(),
      }),
    );
    expect(value.errors.value).toEqual({});
    await value.submit();
    expect(save).not.toHaveBeenCalled();
    value.updateDetailSupply(issueDetailId, { isSupplied: true });
    await value.submit();
    expect(save).not.toHaveBeenCalled();
    value.updateDetailSupply(issueDetailId, { projectConvertedQuantity: '180' });
    await value.submit();
    expect(save).not.toHaveBeenCalled();
    value.updateDetailSupply(issueDetailId, { quantityToSupply: '3' });
    await value.submit();
    expect(save).not.toHaveBeenCalled();
    value.updateDetailSupply(issueDetailId, { quantityToSupply: '2' });
    await value.submit();
    expect(value.message.value).toBe('Stock insuficiente');
    expect(value.values.details[0]!.projectConvertedQuantity).toBe('180');
    expect(onSaved).not.toHaveBeenCalled();
    await value.submit();
    expect(save).toHaveBeenCalledTimes(2);
    expect(onSaved).toHaveBeenCalledWith(confirmation);
    expect(save.mock.calls[1]![0].target.mode).toBe('supply');
    wrapper.unmount();
  });
  it('devolución limita por el saldo leído, conserva precisión y exige reintento explícito', async () => {
    const detail = {
      ...document().details[0]!,
      suppliedQuantity: 2.12,
      returnedQuantity: 1.1,
      isSupplied: true,
    };
    const send = vi
      .spyOn(issueService, 'returnDetail')
      .mockRejectedValueOnce(new Error('Saldo cambió'))
      .mockResolvedValue(confirmation);
    const onSaved = vi.fn();
    const { value, wrapper } = mountComposable(() =>
      useIssueReturn({
        resource: 'materials',
        document: document(),
        detail,
        onSaved,
        onDenied: vi.fn(),
      }),
    );
    expect(value.availableQuantity).toBe(1.02);
    expect(value.errors.value).toEqual({});
    value.update('returnQuantity', '1.03');
    await value.submit();
    expect(send).not.toHaveBeenCalled();
    value.update('returnQuantity', '1.02');
    await value.submit();
    expect(value.message.value).toBe('Saldo cambió');
    expect(value.values.returnQuantity).toBe('1.02');
    await value.submit();
    expect(onSaved).toHaveBeenCalledWith(confirmation);
    wrapper.unmount();
    await value.submit();
    expect(send).toHaveBeenCalledTimes(2);
  });
  it('el modo se resuelve después de leer y no con el estado viejo del listado', async () => {
    const doc = { ...document(), fulfillmentStatus: 'Surtido' };
    vi.spyOn(issueService, 'get').mockResolvedValue(doc);
    const { value, wrapper } = mountComposable(() =>
      useIssueActions({
        resource: 'materials',
        canManage: () => true,
        canSupply: () => true,
        canRead: () => true,
        reload: vi.fn(),
        onError: vi.fn(),
      }),
    );
    await value.open(document(), 'edit');
    expect(value.editor.value?.mode).toBe('edit');
    expect(value.editor.value?.document?.fulfillmentStatus).toBe('Surtido');
    value.close();
    await value.open(document(), 'supply');
    expect(value.editor.value).toBeNull();
    expect(value.readError.value).toMatch(/estado/);
    expect(value.canRetry.value).toBe(false);
    wrapper.unmount();
  });
  it('no muestra errores iniciales; cliente/área reinician dependencias y filtran personas', async () => {
    const lookup = vi
      .spyOn(issueLookupService, 'list')
      .mockImplementation(async ({ kind }) =>
        pageOf(
          kind === 'clients'
            ? [{ id: issue.clientId, title: 'GPG INTERNO', data: {} }]
            : kind === 'departments'
              ? [{ id: issue.departmentId, title: 'SISTEMAS', data: {} }]
              : [],
        ),
      );
    const { value, wrapper } = mountComposable(() =>
      useIssueEditor({
        resource: 'materials',
        target: { mode: 'create' },
        has: () => true,
        onSaved: vi.fn(),
        onDenied: vi.fn(),
      }),
    );
    await flushPromises();
    value.blur('clientId');
    expect(value.errors.value).toEqual({});
    value.headerSelection.clients.updateSearch('');
    await flushPromises();
    value.update('clientId', issue.clientId);
    value.update('departmentId', issue.departmentId);
    await flushPromises();
    value.headerSelection.advisors.updateSearch('');
    value.headerSelection.requesters.updateSearch('');
    await flushPromises();
    expect(lookup.mock.calls.some(([query]) => query.filters?.role === 'Coordinador')).toBe(true);
    expect(
      lookup.mock.calls.some(([query]) => query.filters?.recommendForClientId === issue.clientId),
    ).toBe(true);
    expect(
      lookup.mock.calls.some(
        ([query]) => query.kind === 'clients' && query.filters?.onlyActive === 'true',
      ),
    ).toBe(true);
    expect(lookup.mock.calls.some(([query]) => query.filters?.department === 'SISTEMAS')).toBe(
      true,
    );
    expect(value.values.projectNumber).toBe('120010');
    value.update('requesterId', issue.requesterId);
    value.update('departmentId', 'another');
    expect(value.values.requesterId).toBe('');
    wrapper.unmount();
  });
});

it('alta rápida de cliente conserva la opción fuera de la primera página y no modifica después del desmontaje', async () => {
  vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
  const { value, wrapper } = mountComposable(() =>
    useIssueEditor({
      resource: 'materials',
      target: { mode: 'create' },
      has: () => true,
      onSaved: vi.fn(),
      onDenied: vi.fn(),
    }),
  );
  const option = { id: issue.clientId, title: 'Cliente nuevo', data: {} };
  value.headerSelection.selectCreatedClient(option);
  await flushPromises();
  expect(value.values.clientId).toBe(option.id);
  expect(value.headerSelection.initialOptions.value.clientId).toEqual(option);
  wrapper.unmount();
  value.headerSelection.selectCreatedClient({ ...option, id: 'otro' });
  expect(value.values.clientId).toBe(option.id);
});

it.each(['view', 'return'] as const)(
  'el modo %s conserva el documento e impide captura y escritura',
  async (mode) => {
    const save = vi.spyOn(issueService, 'save');
    const original = document();
    const { value, wrapper } = mountComposable(() =>
      useIssueEditor({
        resource: 'materials',
        target: { mode, document: original },
        has: () => true,
        onSaved: vi.fn(),
        onDenied: vi.fn(),
      }),
    );
    value.update('observations', 'Cambio indebido');
    await value.submit();
    expect(value.values.observations).toBe(original.observations);
    expect(value.errors.value).toEqual({});
    expect(save).not.toHaveBeenCalled();
    wrapper.unmount();
  },
);

it('editar conserva las partidas canceladas o surtidas al quitar un detalle disponible', () => {
  vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
  const original = document();
  original.details.push(
    { ...original.details[0]!, id: 'canceled', isCanceled: true },
    { ...original.details[0]!, id: 'supplied', isOriginallySupplied: true, isSupplied: true },
  );
  const { value, wrapper } = mountComposable(() =>
    useIssueEditor({
      resource: 'materials',
      target: { mode: 'edit', document: original },
      has: () => true,
      onSaved: vi.fn(),
      onDenied: vi.fn(),
    }),
  );
  value.removeDetail('canceled');
  value.removeDetail('supplied');
  value.removeDetail(issueDetailId);
  expect(value.values.details.map((row) => row.id)).toEqual(['canceled', 'supplied']);
  expect(original.details.map((row) => row.id)).toEqual([issueDetailId, 'canceled', 'supplied']);
  wrapper.unmount();
});

it('el surtido protege detalles persistidos/cancelados y desmarcar limpia sólo la cantidad de proyecto de la captura', async () => {
  const original = document();
  original.details.push({
    ...original.details[0]!,
    id: 'persisted',
    isSupplied: true,
    isOriginallySupplied: true,
    projectConvertedQuantity: '80',
  });
  original.details.push({ ...original.details[0]!, id: 'canceled', isCanceled: true });
  const { value, wrapper } = mountComposable(() =>
    useIssueEditor({
      resource: 'materials',
      target: { mode: 'supply', document: original },
      has: () => true,
      onSaved: vi.fn(),
      onDenied: vi.fn(),
    }),
  );
  value.updateDetailSupply('persisted', { isSupplied: false, projectConvertedQuantity: '10' });
  value.updateDetailSupply('canceled', { isSupplied: true });
  value.updateDetailSupply(issueDetailId, {
    isSupplied: true,
    projectConvertedQuantity: '180',
    quantityToSupply: '0.5',
  });
  value.updateDetailSupply(issueDetailId, { isSupplied: false });
  expect(value.values.details[0]).toMatchObject({
    isSupplied: false,
    projectConvertedQuantity: '',
  });
  expect(value.values.details[1]).toMatchObject({
    isSupplied: true,
    projectConvertedQuantity: '80',
  });
  expect(value.values.details[2]!.isSupplied).toBe(false);
  expect(original.details[0]!.projectConvertedQuantity).toBe('');
  wrapper.unmount();
});

it.each(['KILOGRAMOS', 'METRO LINEAL'])(
  'solicita fracciones de %s conservando la unidad',
  async (name) => {
    vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
    const added = vi.fn();
    const entry = mountComposable(() =>
      useIssueLineEntry({
        resource: 'consumables',
        isDisabled: () => false,
        canRead: () => true,
        isWarehouse: () => false,
        onAdd: added,
      }),
    );
    const item = mapIssueItemOption(
      {
        ...material,
        material: {
          ...material.material,
          type: 'CONSUMABLE',
          base: 1,
          height: 1,
          presentation: { ...material.material.presentation, name },
        },
      },
      'consumables',
    );
    entry.value.selected.value = item;
    entry.value.update('itemId', item.id);
    expect(entry.value.canEnterQuantity.value).toBe(false);
    entry.value.setPresentation(true);
    expect(entry.value.canEnterQuantity.value).toBe(true);
    entry.value.update('quantity', '0.75');
    await entry.value.add();
    expect(added).toHaveBeenCalledWith(
      expect.objectContaining({ quantity: 0.75, convertedQuantity: 0.75 }),
    );
    entry.wrapper.unmount();
  },
);

it.each(['materials', 'wastes'] as const)(
  'captura tiras iguales de un rollo en %s como partidas independientes y conserva la base',
  async (resource) => {
    vi.spyOn(issueLookupService, 'list').mockResolvedValue(pageOf([]));
    const added = vi.fn();
    const entry = mountComposable(() =>
      useIssueLineEntry({
        resource,
        isDisabled: () => false,
        canRead: () => true,
        isWarehouse: () => true,
        onAdd: added,
      }),
    );
    const item = mapIssueItemOption(
      resource === 'wastes'
        ? {
            ...waste,
            sourceMaterialId: ids.material,
            presentation: { ...waste.presentation, name: 'ROLLO' },
            unitMeasure: { ...waste.unitMeasure, symbol: 'M2' },
            base: 2,
            height: 50,
          }
        : {
            ...material,
            material: {
              ...material.material,
              type: 'MATERIAL',
              presentation: { ...material.material.presentation, name: 'ROLLO' },
              base: 2,
              height: 50,
            },
          },
      resource,
    );
    entry.value.selected.value = item;
    entry.value.update('itemId', item.id);
    entry.value.setPresentation(true);
    entry.value.update('quantity', '5.25');
    await entry.value.add();
    expect(entry.value.values.itemId).toBe(item.id);
    expect(entry.value.values.quantity).toBe('');
    entry.value.update('quantity', '5.25');
    await entry.value.add();
    expect(added).toHaveBeenCalledTimes(2);
    const [first, second] = added.mock.calls.map(([row]) => row);
    expect(first).toMatchObject({
      base: 2,
      height: 5.25,
      quantity: 5.25,
      rollLength: 50,
      convertedQuantity: 10.5,
    });
    expect(second.id).not.toBe(first.id);
    const details = addIssueDetail([first], second);
    expect(details).toEqual([first, second]);
    const values = { ...createInitialIssueValues(document()), details };
    const schema = createIssueValidationSchema({
      resource,
      mode: 'create',
      getValues: () => values,
    });
    expect(schema.details?.()).toBe(true);
    entry.wrapper.unmount();
  },
);

it('muestra la partida histórica aunque cambien el nombre y las medidas del catálogo', () => {
  const source = structuredClone(issue);
  source.details[0]!.materialName = 'Nombre histórico';
  const row = source.details[0]!;
  Object.assign(row, { materialSpecification: { ...row.material, base: '2', height: '3' } });
  Object.assign(row.material, {
    name: 'Nombre vigente',
    type: 'CONSUMABLE',
    base: '4',
    height: '5',
  });
  expect(normalizeIssueDocument(source, 'materials').details[0]).toMatchObject({
    name: 'Nombre histórico',
    base: 2,
    height: 3,
  });
  expect(source.details[0]!.materialName).toBe('Nombre histórico');
});
