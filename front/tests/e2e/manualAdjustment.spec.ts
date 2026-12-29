import { expect, test } from '@playwright/test';
import { PERMISSIONS } from '@nexus/permissions';
import { ids, material, pageOf } from '../fixtures/inventory.js';
import { issuePermissions } from '../fixtures/issues.js';
import { purchasePermissions } from '../fixtures/purchases.js';
import { mockIssues } from './issueFixtures.js';
import { mockPurchases } from './purchaseFixtures.js';
import { chooseOption } from './warehouseFixtures.js';

const cases = [
  {
    path: '/compras/materiales',
    newLabel: 'Nueva compra',
    formTitle: 'Registrar compra de materiales',
    resource: 'materials',
    label: 'Material',
    itemName: /Lona/,
    version: 3,
    id: ids.material,
    mock: mockPurchases,
    permissions: purchasePermissions,
  },
  {
    path: '/salidas/mermas',
    newLabel: 'Nueva salida',
    formTitle: 'Registrar salida de mermas',
    resource: 'wastes',
    label: 'Merma',
    itemName: /Sobrante de lona/,
    version: 2,
    id: ids.waste,
    mock: mockIssues,
    permissions: issuePermissions,
  },
];

for (const scenario of cases) {
  test(`${scenario.path}: la casilla aplica un ajuste en la existencia seleccionada`, async ({
    page,
  }) => {
    const { writes } = await scenario.mock(page, [
      ...scenario.permissions,
      PERMISSIONS.INVENTORY_ADJUST_STOCK_MANUAL,
    ]);
    if (scenario.resource === 'materials') {
      await page.route('**/api/warehouse/materials?**', (route) =>
        route.fulfill({ json: pageOf([material]) }),
      );
    }
    const adjustments: unknown[] = [];
    await page.route(`**/api/warehouse/${scenario.resource}/${scenario.id}/stock`, (route) => {
      expect(route.request().method()).toBe('PATCH');
      adjustments.push(route.request().postDataJSON());
      const code = scenario.resource === 'wastes' ? 'UPDATED_WASTE' : 'UPDATED_MATERIAL';
      return route.fulfill({ json: { code } });
    });

    await page.goto(scenario.path);
    await expect(
      page.getByRole('checkbox', { name: 'Ajuste de inventario', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: scenario.newLabel, exact: true }).click();
    const registration = page.getByRole('dialog', { name: scenario.formTitle, exact: true });
    const observations = registration.getByLabel('Observaciones', { exact: true });
    await observations.fill('Captura en curso');
    const checkbox = registration.getByRole('checkbox', {
      name: 'Ajuste de inventario',
      exact: true,
    });
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();
    const picker = page.getByRole('dialog', { name: 'Ajuste de inventario', exact: true });
    await checkbox.check();
    await picker.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(registration).toBeVisible();
    await expect(observations).toHaveValue('Captura en curso');
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();
    await picker.getByRole('combobox', { name: scenario.label, exact: true }).click();
    await page
      .getByRole('listbox', { name: scenario.label })
      .getByRole('option', { name: scenario.itemName })
      .click();

    const editor = page.getByRole('dialog', { name: /^Ajustar stock/ });
    const stock = editor.getByRole('region', { name: 'Existencias', exact: true });
    await stock.getByRole('spinbutton', { name: 'Nuevo stock', exact: true }).fill('6');
    await chooseOption(page, 'Motivo del ajuste', 'Conteo físico', editor);
    await editor.getByRole('button', { name: 'Aplicar ajuste', exact: true }).click();
    await expect(editor).toBeHidden();
    await expect(registration).toBeHidden();
    expect(adjustments).toEqual([
      expect.objectContaining({
        expectedVersion: scenario.version,
        newStock: 6,
        ...(scenario.resource === 'materials' ? { supplierId: ids.supplier } : {}),
      }),
    ]);
    expect(writes).toHaveLength(0);
  });
}

test('la casilla no se ofrece con los permisos ordinarios de compra', async ({ page }) => {
  await mockPurchases(
    page,
    purchasePermissions.filter(
      (permission) => permission !== PERMISSIONS.INVENTORY_ADJUST_STOCK_MANUAL,
    ),
  );
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
  const registration = page.getByRole('dialog', {
    name: 'Registrar compra de materiales',
    exact: true,
  });
  await expect(registration).toBeVisible();
  await expect(
    registration.getByRole('checkbox', { name: 'Ajuste de inventario', exact: true }),
  ).toHaveCount(0);
});
