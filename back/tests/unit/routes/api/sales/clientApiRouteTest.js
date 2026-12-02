import { describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();
const put = vi.fn();
const authorizeUserApi = vi.fn(permission => `authorize:${ permission }`);
const verifyApiTokenRequired = vi.fn();
const validate = vi.fn();
const clientValidation = [vi.fn()];
const clientEditValidation = [vi.fn()];
const getAllClients = vi.fn();
const registerClient = vi.fn();
const editClient = vi.fn();
const getDuplicateClients = vi.fn();
const getClientMergePreview = vi.fn();
const confirmClientMerge = vi.fn();

vi.mock('express', () => ({
  default: {
    Router: () => ({ get, post, put })
  }
}));

vi.mock('../../../../../src/middleware/authMiddleware.js', () => ({
  authorizeUserApi,
  verifyApiTokenRequired
}));

vi.mock('../../../../../src/middleware/validatorMiddleware.js', () => ({ validate }));

vi.mock('../../../../../src/validators/forms/clientValidations.js', () => ({ clientValidation, clientEditValidation }));

vi.mock('../../../../../src/controllers/api/sales/clientController.js', () => ({
  editClient,
  getAllClients,
  getDuplicateClients,
  getClientMergePreview,
  confirmClientMerge,
  registerClient
}));

const { PERMISSIONS } = await import('../../../../../src/shared/constants/permissions.js');
const { default: clientApiRoutes } = await import('../../../../../src/routes/api/sales/clientApiRoute.js');

describe('clientApiRoute', () => {
  it('valida las altas y ediciones antes de comprobar su permiso y ejecutar el controller', () => {
    expect(clientApiRoutes).toEqual({ get, post, put });
    expect(post).toHaveBeenCalledWith(
      '/',
      verifyApiTokenRequired,
      clientValidation,
      validate,
      `authorize:${ PERMISSIONS.CLIENTS_CREATE }`,
      registerClient
    );
    expect(put).toHaveBeenCalledWith(
      '/:id',
      verifyApiTokenRequired,
      clientEditValidation,
      validate,
      `authorize:${ PERMISSIONS.CLIENTS_UPDATE }`,
      editClient
    );
  });
  it('protege listado, vista previa y unificación con el permiso de Sistemas', () => {
    const access = [verifyApiTokenRequired, `authorize:${PERMISSIONS.CLIENTS_MERGE}`];
    expect(get).toHaveBeenCalledWith('/duplicates', ...access, getDuplicateClients);
    expect(get).toHaveBeenCalledWith('/:id/merge-preview', ...access, getClientMergePreview);
    expect(post).toHaveBeenCalledWith('/:id/merge', ...access, confirmClientMerge);
  });
});
