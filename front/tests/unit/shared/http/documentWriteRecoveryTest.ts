import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import { useDocumentWriteRecovery } from '../../../../src/shared/composables/useDocumentWriteRecovery.js';
import { apiClient } from '../../../../src/shared/http/apiClient.js';
import { ApiError } from '../../../../src/shared/http/apiError.js';

const path = '/warehouse/goods-issues/materials';
const write = {
  path: `${path}/document/details/line/returns`,
  method: 'PATCH',
  payload: { returnQuantity: 1 },
  successCode: 'UPDATED_GOODS_ISSUE',
} as const;
const signal = new AbortController().signal;
const scopes = [] as ReturnType<typeof effectScope>[];

const open = (user = 'actor-a') => {
  const scope = effectScope();
  scopes.push(scope);
  return scope.run(() => useDocumentWriteRecovery(path, () => user))!;
};

afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop();
  sessionStorage.clear();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('recuperación de guardado documental', () => {
  it('conserva la devolución exacta y su clave al recargar después de un 502', async () => {
    const transport = vi
      .spyOn(apiClient, 'request')
      .mockRejectedValueOnce(new ApiError('Servicio no disponible', 502))
      .mockResolvedValueOnce({ code: write.successCode });
    const original = open();
    await expect(original.request(write, signal)).rejects.toThrow('Recuperar guardado');
    await expect(
      original.request({ ...write, payload: { returnQuantity: 2 } }, signal),
    ).rejects.toThrow('pendiente de confirmación');
    expect(transport).toHaveBeenCalledTimes(1);
    expect(open('actor-b').pending.value).toBe(false);

    sessionStorage.clear();
    const reopened = open();
    expect(reopened.pending.value).toBe(true);
    await expect(reopened.recover(signal)).resolves.toMatchObject({ code: write.successCode });
    expect(transport.mock.calls[1]).toEqual(transport.mock.calls[0]);
    expect(transport.mock.calls[0]?.[1]?.headers).toMatchObject({
      'Idempotency-Key': expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(open().pending.value).toBe(false);
  });

  it('retiene la clave ante sesión vencida y permite corregir cuando el servidor confirma el rechazo', async () => {
    const revoked = new ApiError('Sesión vencida', 401);
    const rejected = new ApiError(
      'Cantidad inválida',
      409,
      'ISSUE_RETURN_QUANTITY_CONFLICT',
      {},
      {
        operationRejected: true,
      },
    );
    const transport = vi
      .spyOn(apiClient, 'request')
      .mockRejectedValueOnce(new ApiError('Se perdió la respuesta'))
      .mockRejectedValueOnce(revoked)
      .mockRejectedValueOnce(rejected)
      .mockResolvedValueOnce({ code: write.successCode });
    const recovery = open();

    await expect(recovery.request(write, signal)).rejects.toThrow('Recuperar guardado');
    await expect(recovery.recover(signal)).rejects.toBe(revoked);
    expect(recovery.pending.value).toBe(true);
    await expect(recovery.recover(signal)).rejects.toBe(rejected);
    expect(recovery.pending.value).toBe(false);
    await recovery.request({ ...write, payload: { returnQuantity: 0.5 } }, signal);

    expect(transport.mock.calls[3]?.[1]?.headers).not.toEqual(
      transport.mock.calls[0]?.[1]?.headers,
    );
  });
});
