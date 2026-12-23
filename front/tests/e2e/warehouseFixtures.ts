import { expect, type Locator, type Page } from '@playwright/test';
import {
  consumableMaterial,
  ids,
  material,
  pageOf,
  template,
  user,
  waste,
} from '../fixtures/inventory.js';

export const mockWarehouse = async (
  page: Page,
  permissions = user.permissions,
  options: { materialName?: string; consumableExample?: boolean } = {},
) => {
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { user: { ...user, permissions } } }),
  );
  await page.route('**/api/warehouse/**', async (route) => {
    const { pathname: path, searchParams } = new URL(route.request().url());
    const consumable = options.consumableExample ? consumableMaterial : material;
    if (route.request().method() !== 'GET')
      return route.fulfill({ status: 500, json: { code: 'UNEXPECTED_TEST_WRITE' } });
    const data = path.endsWith('/material-templates')
      ? [template]
      : path.endsWith('/consumables') && searchParams.get('context') === 'summary'
        ? [{ ...consumable, id: consumable.material.id, supplier: undefined }]
        : path.endsWith('/consumables') && options.consumableExample
          ? [consumableMaterial]
          : path.endsWith('/materials') || path.endsWith('/consumables')
            ? [
                options.materialName
                  ? { ...material, material: { ...material.material, name: options.materialName } }
                  : material,
              ]
            : path.endsWith('/wastes')
              ? [waste]
              : path.endsWith('/suppliers')
                ? [{ id: ids.supplier, tradeName: 'Proveedor Central' }]
                : path.endsWith('/presentations')
                  ? [template.presentation]
                  : path.endsWith('/unit-measures')
                    ? [template.unitMeasure]
                    : path.endsWith('/reasons')
                      ? [{ id: ids.reason, name: 'Conteo físico' }]
                      : [];
    return route.fulfill({ json: pageOf<unknown>(data) });
  });
};

export const chooseOption = async (
  page: Page,
  label: string,
  option: string,
  scope: Page | Locator = page,
) => {
  const field = scope.getByRole('combobox', { name: label, exact: true });
  if (await field.isDisabled()) {
    await expect(field).toHaveValue(option);
    return;
  }
  await field.click();
  await page
    .getByRole('listbox', { name: label })
    .getByRole('option', { name: option, exact: true })
    .click();
};

export const referenceValue = (scope: Page | Locator, label: string) =>
  scope
    .getByRole('term')
    .and(scope.getByText(label, { exact: true }))
    .locator('..')
    .getByRole('definition');
