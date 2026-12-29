import { inventorySections } from '../../../../src/modules/warehouse/formFields.js';
import {
  initialInventoryValues,
  previewWaste,
} from '../../../../src/modules/warehouse/formModel.js';
import { inventoryCatalogService } from '../../../../src/modules/warehouse/services/inventoryCatalogService.js';
import { normalizeInventoryRow } from '../../../../src/modules/warehouse/mappers/inventoryMapper.js';
import { defineComponent, h } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useInventoryEditor } from '../../../../src/modules/warehouse/composables/useInventoryEditor.js';
import { materialCatalogService } from '../../../../src/shared/services/materialCatalogService.js';
import { inventoryService } from '../../../../src/modules/warehouse/services/inventoryService.js';
import { ApiError } from '../../../../src/shared/http/apiError.js';
import { ids, material, pageOf, template, user, waste } from '../../../fixtures/inventory.js';
import type {
  EditorTarget,
  InventoryField,
  InventoryResource,
} from '../../../../src/modules/warehouse/inventory.js';

const openEditor = (
  resource: InventoryResource,
  target: EditorTarget,
  lookup?: typeof inventoryCatalogService.lookup,
  creationContext?: 'goodsReceipt',
) => {
  let editor!: ReturnType<typeof useInventoryEditor>;
  const saved = vi.fn();
  vi.spyOn(materialCatalogService, 'list').mockResolvedValue(pageOf([]));
  const catalog = vi.spyOn(inventoryCatalogService, 'lookup');
  if (lookup) catalog.mockImplementation(lookup);
  else catalog.mockResolvedValue(pageOf([]));
  const request = vi
    .spyOn(inventoryService, 'mutate')
    .mockResolvedValue({ code: 'UPDATED_MATERIAL' });
  const wrapper = mount(
    defineComponent({
      setup() {
        editor = useInventoryEditor({
          resource,
          target,
          userId: user.id,
          creationContext,
          onSaved: saved,
          onUnauthorized: vi.fn(),
        });
        return () => h('div');
      },
    }),
  );
  return { editor, saved, request, wrapper };
};
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it.each(['materials', 'consumables', 'wastes'] as const)(
  'el ajuste de PIEZA en %s y el mínimo de merma exigen enteros y conservan la versión',
  async (resource) => {
    const actions = resource === 'wastes' ? (['stock', 'edit'] as const) : (['stock'] as const);
    for (const action of actions) {
      const row = normalizeInventoryRow(resource === 'wastes' ? waste : material);
      row.presentation = 'PIEZA';
      const { editor, request, wrapper } = openEditor(resource, { action, row });
      const field = action === 'stock' ? 'newStock' : 'minStock';
      if (action === 'stock') editor.update('reasonId', ids.reason);
      editor.update(field, '1.5');
      await editor.submit();
      expect(request).not.toHaveBeenCalled();
      expect(editor.errors.value[field]).toMatch(/enteras/);
      expect(editor.values[field]).toBe('1.5');
      editor.update(field, '2');
      await editor.submit();
      expect(request).toHaveBeenCalledWith(
        resource,
        action,
        expect.objectContaining({ [field]: 2, expectedVersion: row.version }),
        row.entityId,
        expect.any(AbortSignal),
      );
      wrapper.unmount();
      vi.restoreAllMocks();
    }
  },
);

describe('captura Vue de inventario: contratos y reintentos (DP-VUE-WH-002/003)', () => {
  it.each(['materials', 'consumables'] as const)(
    'selecciona proveedor creado en %s sin perder captura ni depender de la página remota',
    async (resource) => {
      const { editor, wrapper } = openEditor(resource, {
        action: 'create',
        initialName: 'Nombre buscado',
      });
      expect(editor.values.name).toBe('Nombre buscado');
      const created = { id: ids.supplier, title: 'Proveedor nuevo', data: {} };
      editor.selectCreatedSupplier({ ...created, isDisabled: true });
      expect(editor.values.supplierId).toBe('');
      expect(editor.message.value).toContain('inactivo');
      editor.selectCreatedSupplier(created);
      await flushPromises();
      expect(editor.values.supplierId).toBe(ids.supplier);
      expect(editor.selectedSupplier.value).toEqual(created);
      expect(editor.values.name).toBe('Nombre buscado');
      wrapper.unmount();
      editor.selectCreatedSupplier({ ...created, id: 'otro' });
      expect(editor.values.supplierId).toBe(ids.supplier);
    },
  );
  it.each(['materials', 'consumables', 'wastes'] as const)(
    'abrir %s y perder el foco sin capturar no muestra errores; enviar sí valida',
    async (resource) => {
      const { editor, request } = openEditor(resource, { action: 'create' });
      await flushPromises();
      const field = 'materialId';
      await editor.blur(field);
      await editor.blur('supplierId');
      expect(editor.errors.value).toEqual({});
      editor.update(field, ' ');
      await editor.blur(field);
      expect(editor.errors.value[field]).toBeTruthy();
      expect(editor.errors.value.supplierId).toBeUndefined();
      await editor.submit();
      expect(editor.errors.value.supplierId).toBeTruthy();
      expect(request).not.toHaveBeenCalled();
    },
  );
  it.each(['materials', 'consumables'] as const)(
    'eliminar %s usa la relación con el proveedor y no el id del material',
    async (resource) => {
      const { editor, request } = openEditor(resource, {
        action: 'delete',
        row: normalizeInventoryRow(material),
      });
      await editor.submit();
      expect(request).toHaveBeenCalledWith(
        resource,
        'delete',
        {},
        ids.offer,
        expect.any(AbortSignal),
      );
    },
  );
  it.each(['materials', 'consumables'] as const)(
    'editar %s envía únicamente los datos y la versión de la oferta',
    async (resource) => {
      const { editor, request, saved } = openEditor(resource, {
        action: 'edit',
        row: normalizeInventoryRow(material),
      });
      editor.update('maxUnitCost', '110');
      await editor.submit();
      expect(request).toHaveBeenCalledWith(
        resource,
        'edit',
        {
          maxUnitCost: 110,
          minStock: 5,
          isActive: true,
          supplierId: ids.supplier,
          expectedVersion: 3,
        },
        ids.material,
        expect.any(AbortSignal),
      );
      expect(saved).toHaveBeenCalledOnce();
    },
  );

  it.each(['materials', 'consumables', 'wastes'] as const)(
    'ajustar %s conserva el saldo capturado y la versión original',
    async (resource) => {
      const row = normalizeInventoryRow(resource === 'wastes' ? waste : material);
      const { editor, request } = openEditor(resource, { action: 'stock', row });
      editor.update('newStock', '12.5');
      editor.update('reasonId', ids.reason);
      await editor.submit();
      expect(request.mock.calls[0]?.[2]).toEqual({
        newStock: 12.5,
        reasonId: ids.reason,
        observations: '',
        expectedVersion: row.version,
        ...(resource === 'wastes' ? {} : { supplierId: ids.supplier }),
      });
    },
  );

  it.each([
    ['newStock', '-1'],
    ['newStock', 'no'],
    ['reasonId', ''],
    ['reasonId', 'otro'],
  ] as const)('bloquea un ajuste con %s=%s antes de enviar', async (field, value) => {
    const { editor, request } = openEditor('materials', {
      action: 'stock',
      row: normalizeInventoryRow(material),
    });
    editor.update('reasonId', ids.reason);
    editor.update(field, value);
    await editor.submit();
    expect(request).not.toHaveBeenCalled();
    expect(editor.errors.value[field]).toBeTruthy();
  });

  it('el alta del consumible vincula el artículo seleccionado y sólo envía datos de stock', async () => {
    const { editor, request } = openEditor('consumables', { action: 'create' });
    for (const [field, value] of Object.entries({
      name: 'Cinta',
      materialId: ids.material,
      supplierId: ids.supplier,
      presentationId: ids.presentation,
      unitMeasureId: ids.unit,
      base: '1',
      height: '2.5',
    })) {
      editor.update(field as InventoryField, value);
    }
    await editor.submit();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]?.[2]).toEqual({
      materialId: ids.material,
      supplierId: ids.supplier,
      maxUnitCost: 0,
      minStock: 0,
      isActive: true,
      newStock: 0,
      observations: '',
    });
  });

  it.each(['materials', 'wastes'] as const)(
    'editar %s sin costo recibido exige un costo mayor que cero',
    async (resource) => {
      const data = resource === 'wastes' ? waste : material;
      const { editor, request } = openEditor(resource, {
        action: 'edit',
        row: normalizeInventoryRow({ ...data, maxUnitCost: undefined }),
      });
      await editor.submit();
      expect(request).not.toHaveBeenCalled();
      expect(editor.errors.value.maxUnitCost).toBeTruthy();
      editor.update('maxUnitCost', '0');
      await editor.submit();
      expect(request).not.toHaveBeenCalled();
      expect(editor.errors.value.maxUnitCost).toBeTruthy();
      editor.update('maxUnitCost', '12.50');
      await editor.submit();
      expect(request).toHaveBeenCalledOnce();
      expect(request.mock.calls[0]?.[2].maxUnitCost).toBe(12.5);
    },
  );

  it('cambiar proveedor elimina la referencia y la captura heredada de la merma anterior', async () => {
    const { editor, request } = openEditor('wastes', { action: 'create' });
    vi.mocked(inventoryCatalogService.lookup).mockImplementation(async ({ path }) =>
      pageOf(
        path === 'wastes/material-templates'
          ? [{ id: ids.material, title: 'Lona', data: template }]
          : [],
      ),
    );
    editor.update('supplierId', ids.supplier);
    await flushPromises();
    editor.searchLookup('materialId', '');
    await flushPromises();
    editor.update('materialId', ids.material);
    await flushPromises();
    editor.update('referenceRollTotalWeightKg', '10.25');
    editor.update('coneWeightKg', '0.25');
    editor.update('totalWeightKg', '2.75');
    editor.update('supplierId', '99999999-9999-4999-8999-999999999999');
    await flushPromises();
    for (const field of [
      'materialId',
      'maxUnitCost',
      'referenceRollTotalWeightKg',
      'coneWeightKg',
      'totalWeightKg',
      'base',
      'height',
    ] as const)
      expect(editor.values[field]).toBe('');
    expect(request).not.toHaveBeenCalled();
  });

  it('crear merma no envía nombre y editarla conserva el derivado del material', async () => {
    const lookup = vi.fn(async ({ path }: { path: string }) =>
      pageOf(
        path === 'wastes/material-templates'
          ? [{ id: ids.material, title: 'Lona', data: template }]
          : [],
      ),
    );
    const created = openEditor('wastes', { action: 'create' }, lookup);
    created.editor.update('supplierId', ids.supplier);
    await flushPromises();
    created.editor.searchLookup('materialId', '');
    await flushPromises();
    created.editor.update('materialId', ids.material);
    await flushPromises();
    created.editor.update('referenceRollTotalWeightKg', '10.25');
    created.editor.update('coneWeightKg', '0.25');
    created.editor.update('totalWeightKg', '2.75');
    created.editor.update('initialQuantity', '1');
    await created.editor.submit();
    expect(created.request.mock.calls[0]?.[2]).toMatchObject({
      materialId: ids.material,
      supplierId: ids.supplier,
      base: 2,
      height: 12.5,
      initialQuantity: 1,
    });
    expect(created.request.mock.calls[0]?.[2]).not.toHaveProperty('name');
    created.wrapper.unmount();

    const edited = openEditor('wastes', {
      action: 'edit',
      row: normalizeInventoryRow(waste),
    });
    await edited.editor.submit();
    expect(edited.request.mock.calls.at(-1)?.[2]).toEqual({
      minStock: 1,
      maxUnitCost: 40,
      isActive: true,
      expectedVersion: 2,
    });
  });

  it('conserva cantidad y operationId tras una respuesta incierta y al volver a abrir', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const first = openEditor('wastes', { action: 'add-stock', row: normalizeInventoryRow(waste) });
    first.request.mockRejectedValueOnce(new ApiError('Conexión interrumpida'));
    first.editor.update('quantity', '3');
    first.editor.update('observations', 'Conteo revisado');
    await first.editor.submit();
    const original = first.request.mock.calls[0]![2];
    expect(original.operationId).toMatch(/^[\da-f-]{36}$/);
    expect(first.editor.isPending.value).toBe(true);
    first.wrapper.unmount();
    vi.restoreAllMocks();
    const second = openEditor('wastes', { action: 'add-stock', row: normalizeInventoryRow(waste) });
    second.editor.update('quantity', '999');
    await second.editor.submit();
    expect(second.request.mock.calls[0]?.[2]).toEqual(original);
    expect(localStorage.length).toBe(0);
  });

  it('sin almacenamiento disponible no envía una nueva operación de merma', async () => {
    const { editor, request } = openEditor('wastes', {
      action: 'add-stock',
      row: normalizeInventoryRow(waste),
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Almacenamiento no disponible');
    });
    editor.update('quantity', '2');
    await editor.submit();
    expect(request).not.toHaveBeenCalled();
    expect(editor.message.value).toContain('Almacenamiento');
  });

  it.each([400, 422])(
    'la validación %s mantiene el error junto al campo sin mensaje general',
    async (status) => {
      const { editor, request, saved } = openEditor('materials', {
        action: 'stock',
        row: normalizeInventoryRow(material),
      });
      request.mockRejectedValueOnce(
        new ApiError('Revisa el stock.', status, 'VALIDATION_ERROR', {
          newStock: 'Stock inválido.',
        }),
      );
      editor.update('reasonId', ids.reason);
      await editor.submit();
      expect(editor.errors.value.newStock).toBe('Stock inválido.');
      expect(editor.message.value).toBe('');
      expect(saved).not.toHaveBeenCalled();
      expect(request).toHaveBeenCalledTimes(1);
    },
  );

  it('un error de metadatos del inventario conserva el mensaje general', async () => {
    const { editor, request } = openEditor('materials', {
      action: 'stock',
      row: normalizeInventoryRow(material),
    });
    request.mockRejectedValueOnce(
      new ApiError('Versión inválida.', 400, 'VALIDATION_ERROR', {
        expectedVersion: 'Versión inválida.',
      }),
    );
    editor.update('reasonId', ids.reason);
    await editor.submit();
    expect(editor.message.value).toBe('Versión inválida.');
  });

  it('un conflicto no cambia la versión ni reenvía automáticamente la escritura', async () => {
    const { editor, request, saved } = openEditor('materials', {
      action: 'stock',
      row: normalizeInventoryRow(material),
    });
    request.mockRejectedValue(new ApiError('El registro cambió', 409, 'RECORD_VERSION_CONFLICT'));
    editor.update('reasonId', ids.reason);
    await editor.submit();
    expect(editor.isConflicted.value).toBe(true);
    expect(saved).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0]?.[2].expectedVersion).toBe(3);
  });

  it('al desmontar, una confirmación tardía no cierra ni actualiza otra pantalla', async () => {
    const { editor, wrapper, request, saved } = openEditor('materials', {
      action: 'edit',
      row: normalizeInventoryRow(material),
    });
    let finish!: (value: { code: string }) => void;
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const submitting = editor.submit();
    await vi.waitFor(() => expect(request).toHaveBeenCalledOnce());
    wrapper.unmount();
    finish({ code: 'UPDATED_MATERIAL' });
    await submitting;
    await flushPromises();
    expect(saved).not.toHaveBeenCalled();
  });
});

it.each([false, true])(
  'alta desde Compras oculta sólo las medidas fijadas por presentación (fijas: %s)',
  (isPerPiece) => {
    const target = { action: 'create' as const };
    const preview = previewWaste(initialInventoryValues(target));
    const sections = inventorySections('consumables', target, preview, {
      creationContext: 'goodsReceipt',
      usesMeasurements: isPerPiece,
      isPerPiece,
      hasSupplier: true,
    });
    const fields = sections.find((section) => section.id === 'measurements')?.fields;
    if (isPerPiece) {
      expect(fields).toBeUndefined();
    } else {
      expect(fields?.map((field) => field.name)).toEqual(['base', 'height']);
      expect(fields?.find((field) => field.name === 'height')?.isReadOnly).toBe(false);
    }
  },
);

it('alta, edición y ajuste comparten la sección Existencias con los campos de cada operación', () => {
  const createTarget = { action: 'create' as const };
  const row = normalizeInventoryRow(material);
  const sectionsFor = (target: EditorTarget) =>
    inventorySections('materials', target, previewWaste(initialInventoryValues(target)), {
      usesMeasurements: true,
      hasSupplier: true,
      initialStock: '1.5',
      article: { id: ids.material, title: material.material.name, data: material.material },
    });
  const createSections = sectionsFor(createTarget);
  const adjustSections = sectionsFor({ action: 'stock', row });
  const editSections = sectionsFor({ action: 'edit', row });
  const additionSections = sectionsFor({ action: 'add-stock', row });
  const inventory = (sections: typeof createSections) =>
    sections.find((section) => section.id === 'inventory')!;

  for (const sections of [createSections, adjustSections, editSections, additionSections]) {
    expect(sections.map(({ title }) => title)).toEqual([
      'Material y proveedor',
      'Datos del material',
      'Existencias',
    ]);
  }
  expect(inventory(createSections).summary).toEqual([
    { label: 'Cantidad convertida inicial', value: '150.00' },
    { label: 'Motivo del movimiento', value: 'Stock inicial' },
  ]);
  expect(inventory(createSections).fields.map(({ name }) => name)).toEqual([
    'newStock',
    'minStock',
    'maxUnitCost',
    'isActive',
    'observations',
  ]);
  expect(inventory(editSections).summary).toEqual(inventory(adjustSections).summary);
  expect(inventory(editSections).fields.map(({ name }) => name)).toEqual([
    'minStock',
    'maxUnitCost',
    'isActive',
  ]);
  expect(inventory(adjustSections).fields.map(({ name }) => name)).toEqual([
    'newStock',
    'minStock',
    'maxUnitCost',
    'isActive',
    'reasonId',
    'observations',
  ]);
  expect(inventory(additionSections).fields[0]?.name).toBe('quantity');
});

it('mermas usa las mismas tres secciones en alta, edición, ajuste y entrada', () => {
  const origin = { id: ids.material, title: template.name, data: template };
  const createTarget = { action: 'create' as const };
  const row = normalizeInventoryRow(waste);
  const preview = previewWaste(
    {
      ...initialInventoryValues(createTarget),
      coneWeightKg: '0.25',
      totalWeightKg: '2.75',
      referenceRollTotalWeightKg: '10.25',
    },
    origin,
  );
  const sectionsFor = (target: EditorTarget) =>
    inventorySections('wastes', target, preview, {
      hasSupplier: true,
      usesMeasurements: false,
      template: origin,
      initialStock: '3',
    });
  const states: [EditorTarget, string[]][] = [
    [createTarget, ['initialQuantity', 'observations']],
    [{ action: 'edit', row }, ['minStock', 'maxUnitCost', 'isActive']],
    [{ action: 'stock', row }, ['newStock', 'reasonId', 'observations']],
    [{ action: 'add-stock', row }, ['quantity', 'observations']],
  ];
  for (const [target, editableFields] of states) {
    const sections = sectionsFor(target);
    expect(sections.map(({ title }) => title)).toEqual([
      'Merma y proveedor',
      'Datos de la merma',
      'Existencias',
    ]);
    const editable = sections[2]!.fields
      .filter(({ isReadOnly }) => !isReadOnly)
      .map(({ name }) => name);
    if (target.action === 'create') {
      expect(sections[2]!.summary).toEqual([
        { label: 'Cantidad convertida inicial', value: '75.00' },
      ]);
      expect(editable).toEqual([
        editableFields[0],
        'minStock',
        'maxUnitCost',
        'isActive',
        editableFields[1],
      ]);
    } else {
      expect(editable).toEqual(editableFields);
    }
  }
});

it.each(['KILOGRAMOS', 'METRO LINEAL'])(
  'la presentación %s fija 1 × 1 sin depender de la unidad seleccionada',
  async (name) => {
    const { editor, wrapper } = openEditor(
      'consumables',
      { action: 'create' },
      async (query) =>
        pageOf(
          query.path === 'presentations'
            ? [{ id: ids.presentation, title: name, data: { id: ids.presentation, name } }]
            : query.path === 'unit-measures'
              ? [
                  {
                    id: ids.unit,
                    title: 'OTRA UNIDAD',
                    data: { id: ids.unit, name: 'OTRA UNIDAD', symbol: 'u' },
                  },
                ]
              : [],
        ),
      'goodsReceipt',
    );
    await flushPromises();
    editor.searchLookup('presentationId', '');
    editor.searchLookup('unitMeasureId', '');
    await flushPromises();
    editor.update('presentationId', ids.presentation);
    await flushPromises();
    expect(editor.values.base).toBe('1');
    expect(editor.values.height).toBe('1');
    expect(editor.isPerPiece.value).toBe(true);
    editor.update('unitMeasureId', ids.unit);
    await flushPromises();
    expect(editor.values.base).toBe('1');
    expect(editor.values.height).toBe('1');
    expect(editor.values.presentationId).toBe(ids.presentation);
    wrapper.unmount();
  },
);

it('seleccionar un proveedor recién creado consulta su lista una sola vez aunque estuviera cerrada', async () => {
  const { editor, wrapper } = openEditor('materials', { action: 'create' });
  await flushPromises();
  const lookup = vi.mocked(inventoryCatalogService.lookup);
  expect(lookup.mock.calls.filter(([query]) => query.path === 'suppliers')).toHaveLength(0);
  editor.selectCreatedSupplier({ id: ids.supplier, title: 'Proveedor nuevo', data: {} });
  await flushPromises();
  expect(lookup.mock.calls.filter(([query]) => query.path === 'suppliers')).toHaveLength(1);
  expect(editor.values.supplierId).toBe(ids.supplier);
  expect(editor.selectedSupplier.value?.title).toBe('Proveedor nuevo');
  wrapper.unmount();
});
