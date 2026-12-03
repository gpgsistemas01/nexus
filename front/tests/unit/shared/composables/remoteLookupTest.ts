import { nextTick, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { useRemoteLookup } from '../../../../src/shared/composables/useRemoteLookup.js';
import { ApiError } from '../../../../src/shared/http/apiError.js';
import type { LookupItem } from '../../../../src/shared/lookup.js';
import type { PageResult } from '../../../../src/shared/http/pageRequest.js';
import { mountComposable } from '../../../helpers/mountComposable.js';

const result = (ids: string[], total = ids.length): PageResult<LookupItem> => ({
  data: ids.map((id) => ({ id, title: id, data: {} })),
  recordsFiltered: total,
  recordsTotal: total,
});
afterEach(() => vi.useRealTimers());

it('la espera de búsqueda ya está pendiente y no presenta resultados antiguos como una consulta terminada', async () => {
  vi.useFakeTimers();
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['anterior']))
    .mockResolvedValueOnce(result(['nuevo']));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  value.updateSearch('borrador');
  expect(value.state.value).toMatchObject({
    items: [],
    isLoading: true,
    error: '',
    hasMore: false,
  });
  await vi.advanceTimersByTimeAsync(499);
  expect(request).toHaveBeenCalledTimes(1);
  value.updateSearch('búsqueda final');
  await vi.advanceTimersByTimeAsync(500);
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1]!.slice(0, 2)).toEqual(['búsqueda final', 1]);
  expect(value.state.value).toMatchObject({ isLoading: false, error: '' });
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo']);
});

it('avanza por filas recibidas y termina aunque se repitan IDs entre páginas o dentro de una página', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno', 'uno', 'dos'], 7))
    .mockResolvedValueOnce(result(['dos', 'tres'], 7))
    .mockResolvedValueOnce(result(['tres', 'cuatro'], 7));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  expect(value.items.value.map((item) => item.id)).toEqual(['uno', 'dos']);
  await value.loadMore();
  await value.loadMore();
  expect(value.items.value.map((item) => item.id)).toEqual(['uno', 'dos', 'tres', 'cuatro']);
  expect(value.hasMore.value).toBe(false);
  await value.loadMore();
  expect(request.mock.calls.map((call) => call[1])).toEqual([1, 2, 3]);
});
it('una página vacía termina la carga cuando el conteo del servidor quedó desactualizado', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno'], 99))
    .mockResolvedValueOnce(result([], 99));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  await value.loadMore();
  expect(value.state.value).toMatchObject({ hasMore: false, isLoading: false, error: '' });
  expect(value.items.value.map((item) => item.id)).toEqual(['uno']);
  await value.loadMore();
  expect(request).toHaveBeenCalledTimes(2);
});
it('reintentar una página fallida no avanza el contador ni omite resultados', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno'], 2))
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValueOnce(result(['dos'], 2));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  await value.loadMore();
  expect(value.error.value).toBe('Sin conexión');
  expect(value.items.value.map((item) => item.id)).toEqual(['uno']);
  await value.retry();
  expect(value.items.value.map((item) => item.id)).toEqual(['uno', 'dos']);
  expect(value.hasMore.value).toBe(false);
  expect(request.mock.calls.map((call) => call[1])).toEqual([1, 2, 2]);
});
it('cambiar la búsqueda invalida el reintento de la página vieja sin duplicar el debounce', async () => {
  vi.useFakeTimers();
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno'], 3))
    .mockRejectedValueOnce(new Error('Sin conexión'))
    .mockResolvedValueOnce(result(['nuevo']));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  await value.loadMore();
  value.updateSearch('nueva búsqueda');
  expect(value.error.value).toBe('');
  await value.retry();
  expect(request).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(600);
  expect(request.mock.calls.map((call) => [call[0], call[1]])).toEqual([
    ['', 1],
    ['', 2],
    ['nueva búsqueda', 1],
  ]);
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo']);
});
it('deshabilitar el catálogo limpia errores y opciones; volver a abrirlo comienza en la primera página', async () => {
  const enabled = ref(true);
  const request = vi
    .fn()
    .mockRejectedValueOnce(new Error('Sin permiso'))
    .mockResolvedValueOnce(result(['autorizado']));
  const { value } = mountComposable(() => useRemoteLookup(request, enabled));
  value.updateSearch('');
  await flushPromises();
  expect(value.error.value).toBe('Sin permiso');
  enabled.value = false;
  await nextTick();
  await value.retry();
  expect(value.state.value).toMatchObject({
    items: [],
    isLoading: false,
    error: '',
    hasMore: false,
  });
  expect(request).toHaveBeenCalledTimes(1);
  enabled.value = true;
  await nextTick();
  expect(request).toHaveBeenCalledTimes(1);
  value.updateSearch('');
  await flushPromises();
  expect(value.items.value.map((item) => item.id)).toEqual(['autorizado']);
  expect(request.mock.calls.at(-1)?.[1]).toBe(1);
});
it('desmontar cancela la petición y el debounce y bloquea callbacks conservados por el consumidor', async () => {
  vi.useFakeTimers();
  let finish!: (value: PageResult<LookupItem>) => void;
  const request = vi.fn<
    (search: string, page: number, signal: AbortSignal) => Promise<PageResult<LookupItem>>
  >(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { value, wrapper } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  value.updateSearch('consulta pendiente');
  const signal = request.mock.calls[0]![2];
  wrapper.unmount();
  value.updateSearch('después de desmontar');
  await value.retry();
  await value.refresh();
  await value.loadMore();
  finish(result(['tardío']));
  await vi.advanceTimersByTimeAsync(600);
  await flushPromises();
  expect(signal.aborted).toBe(true);
  expect(request).toHaveBeenCalledTimes(1);
  expect(value.state.value).toMatchObject({
    items: [],
    isLoading: false,
    error: '',
    hasMore: false,
  });
});

it('refrescar un catálogo vuelve a la primera página y sustituye opciones tras una alta', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno'], 2))
    .mockResolvedValueOnce(result(['dos'], 2))
    .mockResolvedValueOnce(result(['nuevo', 'uno'], 3));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  await value.loadMore();
  await value.refresh();
  expect(request.mock.calls.map((call) => call[1])).toEqual([1, 2, 1]);
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo', 'uno']);
  expect(value.hasMore.value).toBe(true);
});

it('actualiza todas las páginas cargadas sin reiniciar la lista ni perder el avance', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(result(['uno', 'dos'], 4))
    .mockResolvedValueOnce(result(['tres', 'cuatro'], 4))
    .mockResolvedValueOnce(result(['nuevo', 'uno'], 4))
    .mockResolvedValueOnce(result(['tres', 'cuatro'], 4));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('');
  await flushPromises();
  await value.loadMore();
  await value.refreshLoaded();

  expect(request.mock.calls.map((call) => [call[0], call[1]])).toEqual([
    ['', 1],
    ['', 2],
    ['', 1],
    ['', 2],
  ]);
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo', 'uno', 'tres', 'cuatro']);
  expect(value.hasMore.value).toBe(false);
});

it('abre bajo demanda y reutiliza los resultados al abrir otra vez la misma búsqueda', async () => {
  const request = vi.fn().mockResolvedValue(result(['opción']));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
  await flushPromises();
  expect(request).not.toHaveBeenCalled();
  value.updateSearch('');
  value.updateSearch('');
  await flushPromises();
  expect(request).toHaveBeenCalledOnce();
  expect(value.items.value.map((item) => item.id)).toEqual(['opción']);
  value.updateSearch('');
  await flushPromises();
  expect(request).toHaveBeenCalledOnce();
});

it('precarga sólo cuando el formulario necesita resolver opciones sin interacción', async () => {
  const request = vi.fn().mockResolvedValue(result(['área asignada']));
  const { value } = mountComposable(() => useRemoteLookup(request, ref(true), { preload: true }));
  await flushPromises();
  expect(value.items.value.map((item) => item.id)).toEqual(['área asignada']);
  expect(request).toHaveBeenCalledOnce();
});

it.each([400, 401, 403, 404, 405, 410, 422])(
  'HTTP %s no ofrece repetir una consulta rechazada definitivamente',
  async (status) => {
    const request = vi.fn().mockRejectedValue(new ApiError('Consulta rechazada', status));
    const { value } = mountComposable(() => useRemoteLookup(request, ref(true)));
    value.updateSearch('');
    await flushPromises();
    expect(value.state.value).toMatchObject({ error: 'Consulta rechazada', canRetry: false });
    await value.retry();
    value.updateSearch('');
    expect(request).toHaveBeenCalledOnce();
  },
);

it('refrescar con otra búsqueda cancela el debounce y hace una sola petición inmediata', async () => {
  vi.useFakeTimers();
  const request = vi.fn().mockResolvedValue(result(['nuevo']));
  const { value, wrapper } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('pendiente');
  await value.refresh('');
  await vi.advanceTimersByTimeAsync(600);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0]!.slice(0, 2)).toEqual(['', 1]);
  expect(value.search.value).toBe('');
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo']);
  wrapper.unmount();
});

it('refrescar el catálogo todavía cerrado no duplica la primera petición', async () => {
  const request = vi.fn().mockResolvedValue(result(['nuevo']));
  const { value, wrapper } = mountComposable(() => useRemoteLookup(request, ref(true)));
  await value.refresh('');
  expect(request).toHaveBeenCalledTimes(1);
  expect(value.items.value.map((item) => item.id)).toEqual(['nuevo']);
  wrapper.unmount();
});

it('agrupa pulsaciones separadas por menos de 500 ms y descarta la respuesta de una búsqueda sustituida', async () => {
  vi.useFakeTimers();
  let finish!: (page: PageResult<LookupItem>) => void;
  const request = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<PageResult<LookupItem>>((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(result(['final']));
  const { value, wrapper } = mountComposable(() => useRemoteLookup(request, ref(true)));
  value.updateSearch('P');
  await vi.advanceTimersByTimeAsync(300);
  value.updateSearch('Pr');
  await vi.advanceTimersByTimeAsync(300);
  value.updateSearch('Pro');
  value.updateSearch('Pro');
  await vi.advanceTimersByTimeAsync(499);
  expect(request).not.toHaveBeenCalled();
  expect(value.search.value).toBe('Pro');
  await vi.advanceTimersByTimeAsync(1);
  expect(request).toHaveBeenCalledOnce();
  value.updateSearch('Proveedor final');
  expect(request.mock.calls[0]![2].aborted).toBe(true);
  finish(result(['anterior']));
  await flushPromises();
  expect(value.items.value).toEqual([]);
  await vi.advanceTimersByTimeAsync(499);
  expect(request).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(1);
  expect(request.mock.calls.map((call) => call[0])).toEqual(['Pro', 'Proveedor final']);
  expect(value.items.value.map((item) => item.id)).toEqual(['final']);
  wrapper.unmount();
});
