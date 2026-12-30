import { expect, test, type Locator, type Page } from '@playwright/test';
import { mdiUnfoldMoreHorizontal } from '@mdi/js';
import { PERMISSIONS } from '@nexus/permissions';
import { mockIssues, openIssueMode } from './issueFixtures.js';
import { chooseOption } from './warehouseFixtures.js';
import { issuePermissions, issueDetailId, departmentId, issueFor } from '../fixtures/issues.js';
import { ids, material, pageOf, user, waste } from '../fixtures/inventory.js';
import { clientData, personData, recordIds } from '../fixtures/records.js';

const externalIssuePermissions = [...issuePermissions, PERMISSIONS.ISSUE_EXTERNAL_PROVIDERS_MANAGE];
const chooseRequesterType = async (
  page: Page,
  dialog: Locator,
  type: 'Persona del área' | 'Proveedor externo',
) => {
  await dialog.getByRole('combobox', { name: 'Tipo de solicitante', exact: true }).press('Enter');
  await page.getByRole('option', { name: type, exact: true }).click();
};

test('salidas: buscar un cliente sin acentos ofrece el registro existente', async ({ page }) => {
  await mockIssues(page);
  await page.route('**/api/sales/clients?**', (route) => {
    const search = new URL(route.request().url()).searchParams.get('search');
    return route.fulfill({
      json: pageOf(search === 'Jose  Garcia' ? [{ ...clientData, name: 'José García' }] : []),
    });
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  const client = dialog.getByRole('combobox', { name: 'Cliente', exact: true });
  await client.fill('Jose  Garcia');
  const existing = page.getByRole('option', { name: 'José García', exact: true });
  await expect(existing).toBeVisible();
  await expect(page.getByRole('button', { name: /Registrar cliente/ })).toHaveCount(0);
  await existing.click();
  await expect(client).toHaveValue('José García');
});

test('salidas: seleccionar un coordinador de GPG INTERNO completa área y proyecto', async ({
  page,
}) => {
  await mockIssues(page);
  const routerArea = { id: departmentId, name: 'ROUTER' };
  const printingArea = { id: recordIds.department, name: 'IMPRESIÓN' };
  await page.route('**/api/sales/clients?**', (route) =>
    route.fulfill({ json: pageOf([{ ...clientData, name: 'GPG INTERNO' }]) }),
  );
  await page.route('**/api/admin/departments?**', (route) => {
    const search = new URL(route.request().url()).searchParams.get('search');
    return route.fulfill({
      json: search
        ? pageOf([routerArea])
        : {
            ...pageOf([printingArea]),
            recordsTotal: 2,
            recordsFiltered: 2,
          },
    });
  });
  await page.route('**/api/admin/persons?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('role') !== 'Coordinador') return route.fulfill({ json: pageOf([personData]) });
    expect(params.get('includeAccesses')).toBe('true');
    return route.fulfill({
      json: pageOf([
        {
          ...personData,
          accesses: [
            { department: routerArea, role: { key: 'coordinator' } },
            { department: printingArea, role: { key: 'operator' } },
          ],
        },
      ]),
    });
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  await chooseOption(page, 'Cliente', 'GPG INTERNO', dialog);
  await chooseOption(page, 'Asesor', personData.fullName, dialog);
  await expect(dialog.getByRole('combobox', { name: 'Área', exact: true })).toHaveValue('ROUTER');
  await expect(dialog.getByLabel('Número de proyecto', { exact: true })).toHaveValue('120007');
  await expect(dialog.getByRole('combobox', { name: 'Solicitante', exact: true })).toBeEnabled();
});

for (const isWarehouse of [true, false]) {
  test(`salidas: captura unidades directas y tiras según el perfil ${isWarehouse ? 'Almacén' : 'operativo'}`, async ({
    page,
  }) => {
    await mockIssues(page);
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        json: {
          user: {
            ...user,
            permissions: issuePermissions,
            organization: { isWarehouse, isSystem: false },
          },
        },
      }),
    );
    const catalog = [
      { name: 'Lona para corte', presentation: 'ROLLO', base: 2, height: 50 },
      { name: 'Insumo por peso', presentation: 'KILOGRAMOS', base: 1, height: 1 },
      { name: 'Material por longitud', presentation: 'METRO LINEAL', base: 1, height: 1 },
    ].map(({ presentation, ...spec }, index) => ({
      ...material,
      material: {
        ...material.material,
        ...spec,
        id: `${material.material.id.slice(0, -1)}${index + 1}`,
        presentation: { ...material.material.presentation, name: presentation },
      },
    }));
    await page.route('**/api/warehouse/materials?**', (route) =>
      route.fulfill({ json: pageOf(catalog) }),
    );
    await page.goto('/salidas/materiales');
    await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
    const dialog = page.getByRole('dialog', {
      name: 'Registrar salida de materiales',
      exact: true,
    });
    const item = dialog.getByRole('combobox', { name: 'Material', exact: true });
    const chooseMaterial = async (name: string) => {
      await item.click();
      await page
        .getByRole('listbox', { name: 'Material' })
        .getByRole('option', { name: new RegExp(name) })
        .click();
    };

    for (const [name, label, unit] of [
      ['Insumo por peso', 'Solicitar en kg', 'kg'],
      ['Material por longitud', 'Solicitar en metros lineales', 'm lineales'],
    ]) {
      await chooseMaterial(name);
      const mode = dialog.getByRole('checkbox', { name: label, exact: true });
      const quantity = dialog.getByRole('spinbutton', {
        name: `Cantidad solicitada (${unit})`,
        exact: true,
      });
      if (isWarehouse) {
        await expect(mode).toHaveCount(0);
      } else {
        await expect(quantity).toHaveCount(0);
        await mode.check();
      }
      await expect(quantity).toBeVisible();
    }

    await chooseMaterial('Lona para corte');
    await dialog.getByRole('checkbox', { name: 'Cortar tira', exact: true }).check();
    await expect(
      dialog.getByRole('textbox', { name: 'Base del rollo (m)', exact: true }),
    ).toHaveValue('2');
    const length = dialog.getByRole('spinbutton', {
      name: 'Altura de la tira (m lineales)',
      exact: true,
    });
    for (const value of ['5.25', '5.25']) {
      await length.fill(value);
      await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
      await expect(length).toHaveValue('');
    }
    await expect(dialog.getByRole('cell', { name: '5.25 m lineales', exact: true })).toHaveCount(2);
    if (isWarehouse) {
      const origins = dialog.getByRole('region', { name: 'Rollos de origen' });
      await expect(
        origins.getByText('Al surtir, el sobrante de cada rollo ingresa al inventario de Mermas.'),
      ).toBeVisible();
      await expect(origins.getByText('Sobrante: 2 × 39.5 m.')).toBeVisible();
      await origins.getByRole('combobox', { name: /Rollo de origen para tira 2/ }).press('Enter');
      await page.getByRole('option', { name: '2', exact: true }).click();
      await expect(origins.getByText('Sobrante: 2 × 44.75 m.')).toHaveCount(2);
    }
  });
}

test('salidas: continúa o descarta una tira pendiente sin registrar la salida', async ({
  page,
}) => {
  const { writes } = await mockIssues(page);
  await page.goto('/salidas/materiales');
  const open = page.getByRole('button', { name: 'Nueva salida', exact: true });
  const editor = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  const length = editor.getByRole('spinbutton', {
    name: 'Altura de la tira (m lineales)',
    exact: true,
  });
  await open.click();
  await chooseOption(page, 'Cliente', clientData.name, editor);
  await chooseOption(page, 'Asesor', personData.fullName, editor);
  await editor.getByLabel('Número de proyecto', { exact: true }).fill('120010');
  await editor.getByRole('combobox', { name: 'Material', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Material' })
    .getByRole('option', { name: /Lona/ })
    .click();
  await editor.getByRole('checkbox', { name: 'Cortar tira', exact: true }).check();
  await expect(length).toBeFocused();
  await length.fill('5.25');
  await editor.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(length).toBeFocused();
  await length.fill('3.75');
  await editor.getByRole('button', { name: 'Regresar', exact: true }).click();

  await open.click();
  await page.getByRole('button', { name: 'Continuar borrador', exact: true }).click();
  await expect(editor.getByRole('cell', { name: '5.25 m lineales', exact: true })).toBeVisible();
  await expect(length).toHaveValue('3.75');
  await expect(editor.getByRole('combobox', { name: 'Asesor', exact: true })).toHaveValue(
    personData.fullName,
  );
  await expect(editor.getByLabel('Número de proyecto', { exact: true })).toHaveValue('120010');
  await editor.getByRole('button', { name: 'Regresar', exact: true }).click();
  await open.click();
  await page.getByRole('button', { name: 'Descartar borrador', exact: true }).click();
  await expect(editor).toBeVisible();
  await expect(length).toHaveCount(0);
  await expect(editor.getByRole('cell', { name: '5.25 m lineales', exact: true })).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test('salidas de mermas: muestra las tiras en metros lineales en tabla y fichas', async ({
  page,
}) => {
  await mockIssues(page);
  await page.route('**/api/warehouse/wastes?**', (route) =>
    route.fulfill({ json: pageOf([{ ...waste, sourceMaterialId: ids.material }]) }),
  );
  await page.goto('/salidas/mermas');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de mermas', exact: true });
  await dialog.getByRole('combobox', { name: 'Merma', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Merma' })
    .getByRole('option', { name: new RegExp(waste.name) })
    .click();
  await dialog.getByRole('checkbox', { name: 'Cortar tira', exact: true }).check();
  const length = dialog.getByRole('spinbutton', {
    name: 'Altura de la tira (m lineales)',
    exact: true,
  });
  for (const value of ['1.25', '0.75']) {
    await length.fill(value);
    await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  }

  const quantities = ['1.25 m lineales', '0.75 m lineales', '2.50', '1.50'];
  for (const value of quantities) {
    await expect(dialog.getByRole('cell', { name: value, exact: true })).toBeVisible();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  const cards = dialog.locator('.responsive-table-cards');
  await expect(cards).toBeVisible();
  for (const value of quantities) {
    await expect(cards.getByText(value, { exact: true })).toBeVisible();
  }
});

test('salidas: muestra fichas en móvil y tabla desplazable desde 600 px', async ({ page }) => {
  await mockIssues(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/salidas/materiales');

  const listCard = page.locator('.responsive-table-card').filter({ hasText: 'SAL-001' }).first();
  await expect(listCard.getByRole('button')).toHaveCount(1);
  await listCard.getByRole('button', { name: 'Consultar salida', exact: true }).click();
  const dialog = page.getByRole('dialog', {
    name: 'Consultar salida de materiales - Folio SAL-001',
    exact: true,
  });
  const detailCards = dialog.locator('.responsive-table-cards');
  await expect(dialog.getByRole('button', { name: 'Surtir salida', exact: true })).toBeVisible();
  await expect(detailCards).toBeVisible();
  await expect(detailCards.locator('dt', { hasText: 'Salida' })).toBeVisible();
  await expect(
    detailCards.getByRole('term').filter({ hasText: 'Costo máximo unitario' }),
  ).toHaveText('Costo máximo unitario');
  await expect(detailCards.getByText('Lona', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const noSort = detailCards.getByRole('button', { name: 'Sin ordenar', exact: true });
  await expect(noSort).toBeDisabled();
  await detailCards.getByRole('combobox', { name: 'Ordenar por' }).press('Enter');
  await page.getByRole('option', { name: 'Salida', exact: true }).click();
  const toDescending = detailCards.getByRole('button', { name: 'Cambiar a orden descendente' });
  await expect(toDescending).toHaveText('Ascendente');
  await toDescending.click();
  const clearSort = detailCards.getByRole('button', { name: 'Quitar orden' });
  await expect(clearSort).toHaveText('Descendente');
  await clearSort.click();
  await expect(noSort).toBeDisabled();

  await page.setViewportSize({ width: 599, height: 844 });
  await expect(detailCards).toBeVisible();
  await expect(dialog.locator('.table-frame--fit-columns .v-table__wrapper')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(599);

  await page.setViewportSize({ width: 600, height: 844 });
  const details = dialog.locator('.table-frame--fit-columns .v-table__wrapper');
  await expect(details).toBeVisible();
  await expect(detailCards).toBeHidden();
  await expect(dialog.getByRole('table')).toBeVisible();
  const quantity = dialog.getByRole('columnheader', { name: 'Salida', exact: true });
  const sortIcon = quantity.locator('.v-data-table-header__sort-icon');
  const sortPath = sortIcon.locator('path');
  await expect(sortIcon).toHaveCSS('opacity', '1');
  await expect(sortPath).toHaveAttribute('d', mdiUnfoldMoreHorizontal);
  await quantity.press('Enter');
  await expect(quantity).toHaveAttribute('aria-sort', 'ascending');
  await expect(sortPath).not.toHaveAttribute('d', mdiUnfoldMoreHorizontal);
  await quantity.press('Enter');
  await expect(quantity).toHaveAttribute('aria-sort', 'descending');
  await quantity.press('Enter');
  await expect(sortPath).toHaveAttribute('d', mdiUnfoldMoreHorizontal);
  await expect(
    dialog.getByRole('columnheader', { name: 'Conversión', exact: true }),
  ).toHaveAttribute('colspan', '2');
  await expect(details).toHaveCSS('overflow-x', 'auto');
  await expect(dialog.getByRole('button', { name: 'Desplazar tabla a la derecha' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(600);

  await page.setViewportSize({ width: 900, height: 844 });
  await expect(details).toHaveCSS('overflow-x', 'auto');
  await expect(dialog.getByRole('button', { name: 'Desplazar tabla a la derecha' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(900);
});

test('salidas: mantiene accesibles los inputs en fichas móviles y tabla desde 600 px', async ({
  page,
}) => {
  await mockIssues(page);
  await page.setViewportSize({ width: 599, height: 844 });
  await page.goto('/salidas/materiales');
  await openIssueMode(page, 'Surtir salida');

  const dialog = page.getByRole('dialog', {
    name: /^Surtir salida de materiales - Folio SAL-001$/,
  });
  const details = dialog.locator('.responsive-table-cards');
  await expect(details).toBeVisible();
  await expect(details.getByRole('checkbox', { name: 'Surtir: Lona', exact: true })).toBeVisible();
  await expect(
    details.getByRole('spinbutton', { name: 'Cantidad de proyecto: Lona', exact: true }),
  ).toBeVisible();
  await expect(
    details.getByRole('spinbutton', { name: 'Cantidad a surtir: Lona', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(599);

  await page.setViewportSize({ width: 600, height: 844 });
  await expect(dialog.locator('.responsive-table-cards')).toBeHidden();
  await expect(
    dialog.getByRole('spinbutton', { name: 'Cantidad de proyecto: Lona' }),
  ).toBeVisible();
  await expect(dialog.getByRole('spinbutton', { name: 'Cantidad a surtir: Lona' })).toBeVisible();
});

for (const [path, resource] of [
  ['materiales', 'materials'],
  ['consumibles', 'consumables'],
  ['mermas', 'wastes'],
] as const) {
  test(`salidas ${path}: PIEZA y devolución total conservan el cumplimiento del documento`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const { reads, writes, docs } = await mockIssues(page, undefined, 'Surtido');
    const line = docs[resource].details[0]!;
    if (line.material) line.material.presentation.name = 'PIEZA';
    else if ('waste' in line) line.waste.presentation.name = 'PIEZA';
    if (resource === 'wastes') await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/salidas/${path}`);
    await expect(
      page.getByRole('button', { name: 'Devolver detalle de salida', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
    const main = page.getByRole('dialog', {
      name: /^Consultar salida( de merma)? - Folio SAL-001$/,
    });
    await expect(main).toBeVisible();
    const issueReads = () => reads.filter((url) => url.pathname.endsWith(`/${docs[resource].id}`));
    expect(issueReads()).toHaveLength(1);
    await main.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
    const detail = page.getByRole('dialog', { name: 'Devolver detalle de salida', exact: true });
    await expect(detail.getByText(/^Folio SAL-001 · /)).toBeVisible();
    expect(issueReads()).toHaveLength(1);
    await expect(detail.getByLabel('Cantidad a devolver', { exact: true })).toHaveAttribute(
      'step',
      '1',
    );
    await detail.getByLabel('Cantidad a devolver', { exact: true }).fill('0.5');
    await detail.getByRole('button', { name: 'Devolver', exact: true }).click();
    await expect(
      detail.getByText(/Las cantidades con presentación PIEZA deben ser enteras/),
    ).toBeVisible();
    expect(writes).toHaveLength(0);
    await detail.getByLabel('Cantidad a devolver', { exact: true }).fill('1');
    await detail.getByRole('button', { name: 'Devolver', exact: true }).click();
    await expect(detail).toBeHidden();
    await expect(main).toBeVisible();
    await expect(
      main.getByRole('button', { name: 'Devolver detalle de salida', exact: true }),
    ).toBeEnabled();
    await main.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
    await expect(detail.getByLabel('Cantidad a devolver', { exact: true })).toHaveAttribute(
      'max',
      '1',
    );
    await detail.getByLabel('Cantidad a devolver', { exact: true }).fill('1');
    await detail.getByRole('button', { name: 'Devolver', exact: true }).click();
    await expect(detail).toBeHidden();
    if (resource === 'wastes') await page.setViewportSize({ width: 1280, height: 844 });
    await expect(main).toBeVisible();
    await expect(main.getByRole('cell', { name: 'Surtido', exact: true })).toBeVisible();
    await expect(
      main.getByRole('button', { name: 'Devolver detalle de salida', exact: true }),
    ).toHaveCount(0);
    expect(writes).toHaveLength(2);
    for (const write of writes)
      expect(write.url.pathname).toContain(`/${docs[resource].id}/details/${line.id}/returns`);
    expect(writes.map((write) => write.data)).toEqual([
      { returnQuantity: 1, observations: '' },
      { returnQuantity: 1, observations: '' },
    ]);
    await main.getByRole('cell', { name: 'Surtido', exact: true }).scrollIntoViewIfNeeded();
    await main.screenshot({
      path: test.info().outputPath('piece-return-confirmed.png'),
      animations: 'disabled',
    });
    await main.getByRole('button', { name: 'Regresar', exact: true }).click();
    const status = page.getByRole('cell').filter({ hasText: 'Devolución total' });
    await expect(status).toContainText('Surtido');
  });
}

test('salidas: recupera una devolución total después de perder la respuesta y recargar', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const { docs } = await mockIssues(page, undefined, 'Surtido');
  const line = docs.materials.details[0]!;
  const sent: { key: string | undefined; data: unknown }[] = [];
  await page.route('**/api/warehouse/goods-issues/materials/*/details/*/returns', (route) => {
    const request = route.request();
    sent.push({ key: request.headers()['idempotency-key'], data: request.postDataJSON() });
    if (sent.length === 1) {
      line.returnedQuantity = String(request.postDataJSON().returnQuantity);
      return route.abort('failed');
    }
    return route.fulfill({ json: { code: 'UPDATED_GOODS_ISSUE' } });
  });

  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
  const main = page.getByRole('dialog', { name: 'Consultar salida de materiales - Folio SAL-001' });
  await main.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Devolver detalle de salida', exact: true });
  await modal.getByLabel('Cantidad a devolver', { exact: true }).fill('2');
  await modal.getByRole('button', { name: 'Devolver', exact: true }).click();
  await expect(
    page.getByRole('alertdialog').getByText(/El guardado está pendiente de confirmación/),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole('cell', { name: /Devolución total/ })).toBeVisible({
    timeout: 25_000,
  });
  const recover = page.getByRole('button', { name: 'Recuperar guardado', exact: true });
  await recover.click();
  await expect(recover).toHaveCount(0);
  expect(sent).toHaveLength(2);
  expect(sent[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  expect(sent[1]).toEqual(sent[0]);
  await expect(page.getByRole('cell', { name: /Devolución total/ })).toBeVisible();
});

test('salidas: permite elegir el surtido de origen y reintentar la devolución', async ({
  page,
}) => {
  const { writes } = await mockIssues(page, undefined, 'Surtido');
  const sourceId = 'de2c80da-f628-4c77-b532-9e16d7eb71ec';
  const message =
    'Selecciona el surtido de origen y ajusta la cantidad a lo disponible en ese surtido.';
  await page.route('**/api/warehouse/goods-issues/materials/*/details/*/returns', (route) => {
    if (route.request().postDataJSON().sourceMovementDetailId) return route.fallback();

    return route.fulfill({
      status: 409,
      json: {
        code: 'ISSUE_RETURN_COST_SOURCE_REQUIRED',
        meta: {
          sources: [
            { id: sourceId, date: '2026-10-07T12:30:00.000Z', quantity: 1 },
            { id: 'unverified', date: null, quantity: 1 },
          ],
        },
      },
    });
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
  await page.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Devolver detalle de salida', exact: true });
  const submit = dialog.getByRole('button', { name: 'Devolver', exact: true });
  await dialog.getByLabel('Cantidad a devolver', { exact: true }).fill('1');
  await submit.click();
  const prompt = page.getByRole('alertdialog', { name: 'No se pudo completar la operación' });
  await expect(prompt.getByText(message, { exact: true })).toBeVisible();
  await prompt.getByRole('button', { name: 'Volver al formulario' }).click();
  await dialog.getByRole('combobox', { name: 'Surtido de origen' }).press('ArrowDown');
  await page.getByRole('option', { name: /de2c80da · Disponible: 1/ }).click();
  await submit.click();
  await expect(dialog).toBeHidden();
  expect(writes.map(({ data }) => data)).toEqual([
    { returnQuantity: 1, observations: '', sourceMovementDetailId: sourceId },
  ]);
});

for (const [path, resource, title, label] of [
  ['materiales', 'materials', 'Salidas de materiales', 'Material'],
  ['consumibles', 'consumables', 'Salidas de consumibles', 'Consumible'],
  ['mermas', 'wastes', 'Salidas de mermas', 'Merma'],
] as const) {
  test(`salidas ${path}: menú Vue, alta sin errores iniciales y payload de solicitud`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(crypto, 'randomUUID', { value: undefined });
    });
    const autoSupply = resource !== 'consumables';
    const permissions = autoSupply
      ? issuePermissions
      : issuePermissions.filter((permission) => permission !== 'issues:auto-supply');
    const { writes, reads } = await mockIssues(page, permissions);
    if (!autoSupply)
      await page.route('**/api/auth/me', (route) =>
        route.fulfill({
          json: {
            user: { ...user, permissions, organization: { isWarehouse: false, isSystem: true } },
          },
        }),
      );
    await page.goto(`/salidas/${path}`);
    await expect(
      page.getByRole('heading', { name: `Tabla de ${title}`, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('columnheader')).toHaveText([
      'Folio',
      'Solicitud',
      'Área',
      'Proyecto',
      'Cliente',
      'Estado surtido',
      '',
    ]);
    await expect(page.getByRole('combobox', { name: 'Área', exact: true })).toHaveValue('SISTEMAS');
    await expect(page.getByRole('combobox', { name: 'Área', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
    const dialog = page.getByRole('dialog', {
      name: `Registrar salida de ${path}`,
      exact: true,
    });
    await expect(dialog.locator('[aria-invalid="true"]')).toHaveCount(0);
    await expect(
      dialog.getByRole('button', { name: 'Registrar cliente', exact: true }),
    ).toHaveCount(0);
    const immediateSupply = dialog.getByRole('checkbox', {
      name: 'Surtir al guardar',
      exact: true,
    });
    if (autoSupply) {
      await expect(immediateSupply).toBeChecked();
      await immediateSupply.uncheck();
      await expect(immediateSupply).not.toBeChecked();
      await immediateSupply.check();
    } else {
      await expect(immediateSupply).not.toBeChecked();
      await immediateSupply.check();
    }
    await dialog.getByLabel('Observaciones', { exact: true }).fill('A'.repeat(501));
    await expect(dialog.getByLabel('Observaciones', { exact: true })).toHaveValue('A'.repeat(500));
    await dialog.getByLabel('Observaciones', { exact: true }).fill('');
    await expect(dialog.getByRole('combobox', { name: 'Área', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('combobox', { name: 'Área', exact: true })).toHaveValue(
      'SISTEMAS',
    );
    await expect(dialog.getByRole('combobox', { name: 'Solicitante', exact: true })).toBeEnabled();
    for (const [field, option] of [
      ['Cliente', clientData.name],
      ['Asesor', personData.fullName],
      ['Área', 'SISTEMAS'],
      ['Solicitante', personData.fullName],
    ]) {
      await chooseOption(page, field!, option!, dialog);
    }
    await dialog.getByLabel('Número de proyecto', { exact: true }).fill('12345678901');
    await expect(dialog.getByLabel('Número de proyecto', { exact: true })).toHaveValue(
      '1234567890',
    );
    await dialog.getByLabel('Número de proyecto', { exact: true }).fill('120010');
    await dialog.getByRole('combobox', { name: label, exact: true }).click();
    await page
      .getByRole('option')
      .filter({ hasText: resource === 'wastes' ? 'Sobrante de lona' : 'Lona' })
      .click();
    await expect(dialog.getByLabel('Presentación', { exact: true })).toHaveValue('ROLLO');
    await expect(dialog.getByLabel('Presentación', { exact: true })).toHaveAttribute(
      'readonly',
      '',
    );
    await dialog.getByLabel('Cantidad', { exact: true }).fill('2');
    await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(dialog.getByLabel('Presentación', { exact: true })).toHaveValue('');
    await expect(dialog.getByRole('combobox', { name: label, exact: true })).toBeFocused();
    await dialog.getByRole('spinbutton', { name: /^Cantidad de proyecto:/ }).fill('80.5');
    await expect(dialog.getByRole('columnheader', { name: 'Salida', exact: true })).toBeVisible();
    await expect(dialog.getByRole('columnheader')).toHaveText([
      ...(resource === 'wastes' ? [] : ['SKU / Código']),
      label,
      'Medidas',
      'Presentación',
      'Salida',
      'Conversión',
      'Costo máximo unitario',
      'Importes',
      'Cantidad de proyecto',
      'Acciones',
      'Base',
      'Altura',
      'Cantidad',
      'Unidad',
      'Monto solicitado',
      'Monto entregado neto',
    ]);
    expect(writes).toHaveLength(0);
    const savePending = resource === 'materials';
    if (savePending) {
      await immediateSupply.uncheck();
      await expect(dialog.getByRole('spinbutton', { name: /^Cantidad de proyecto:/ })).toHaveCount(
        0,
      );
    }
    const draft = dialog.getByRole('row', { name: 'Agregar detalle', exact: true });
    const draftQuantity = draft.getByRole('spinbutton', { name: 'Cantidad', exact: true });
    await draftQuantity.fill('0');
    await draftQuantity.press('Tab');
    await expect(draft.getByText(/^La cantidad debe/)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(writes).toHaveLength(1);
    expect(writes[0]!.method).toBe('POST');
    expect(writes[0]!.data.details).toEqual(
      resource === 'wastes'
        ? [{ wasteId: ids.waste, quantity: 2, projectConvertedQuantity: 80.5 }]
        : [
            {
              materialId: ids.material,
              ...(resource === 'materials' && { supplierId: ids.supplier }),
              quantity: 2,
              ...(!savePending && { projectConvertedQuantity: 80.5 }),
            },
          ],
    );
    expect(writes[0]!.data.supplyImmediately).toBe(!savePending);
    expect(writes[0]!.data).not.toHaveProperty('status');
    expect(writes[0]!.data.departmentId).toBe(departmentId);
    await page.getByLabel('Observaciones contiene:', { exact: true }).fill('otro filtro');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect
      .poll(() => reads.at(-1)?.searchParams.get('observationsSearch'))
      .toBe('otro filtro');
    await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
    await expect.poll(() => reads.at(-1)?.searchParams.get('departmentId')).toBe(departmentId);
    await expect(page.getByRole('combobox', { name: 'Área', exact: true })).toBeDisabled();
    await expect(page.getByRole('combobox', { name: 'Área', exact: true })).toHaveValue('SISTEMAS');
    await expect(page.getByText('Todos los registros', { exact: true })).toBeVisible();
  });

  test(`salidas ${path}: las partidas canceladas no muestran acciones de edición`, async ({
    page,
  }) => {
    const { writes } = await mockIssues(page);
    const doc = issueFor(resource);
    const endpoint =
      resource === 'wastes'
        ? '/api/warehouse/waste-issues'
        : `/api/warehouse/goods-issues/${resource}`;
    await page.route(`${endpoint}/${doc.id}`, (route) =>
      route.fulfill({
        json: {
          [resource === 'wastes' ? 'wasteIssue' : 'goodsIssue']: {
            ...doc,
            details: [
              ...doc.details,
              {
                ...doc.details[0]!,
                id: 'dddddddd-2222-4222-8222-222222222222',
                materialName: 'Detalle cancelado',
                fulfillmentStatus: { name: 'Cancelado' },
              },
            ],
          },
        },
      }),
    );
    await page.goto(`/salidas/${path}`);
    await openIssueMode(page, 'Editar');
    const dialog = page.getByRole('dialog');
    const canceled = dialog.getByRole('row').filter({
      has: page.getByRole('cell', { name: /^Detalle cancelado\b/ }),
    });
    await expect(canceled).toBeVisible();
    await expect(canceled.getByRole('button')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Eliminar detalle', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Eliminar detalle', exact: true })).toHaveCount(
      0,
    );
    await expect(canceled).toBeVisible();
    expect(writes).toHaveLength(0);
  });
}

for (const [path, resource, label] of [
  ['materiales', 'materials', 'Lona'],
  ['consumibles', 'consumables', 'Lona'],
  ['mermas', 'wastes', 'Sobrante de lona'],
] as const) {
  test(`salidas ${path}: oculta la cantidad a surtir de un detalle completo`, async ({ page }) => {
    const { docs } = await mockIssues(page, undefined, 'Surtido parcial');
    const doc = docs[resource];
    const completed = doc.details[0]!;
    completed.suppliedQuantity = '2';
    completed.isSupplied = true;
    completed.fulfillmentStatus.name = 'Surtido';

    await page.goto(`/salidas/${path}`);
    await openIssueMode(page, 'Surtir salida');
    const dialog = page.getByRole('dialog', {
      name: `Surtir salida de ${path} - Folio SAL-001`,
    });
    await expect(
      dialog.locator('.v-table__wrapper').getByText('Completamente surtido', { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByRole('spinbutton', { name: `Cantidad a surtir: ${label}`, exact: true }),
    ).toHaveCount(0);
  });
}

for (const [path, label] of [
  ['materiales', 'Lona'],
  ['consumibles', 'Lona'],
  ['mermas', 'Sobrante de lona'],
] as const) {
  test(
    `salidas ${path}: entregas parciales conservan proyecto y diferencia negativa`,
    { tag: path === 'consumibles' ? '@essential' : [] },
    async ({ page }) => {
      test.setTimeout(60_000);
      const { writes } = await mockIssues(page);
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto(`/salidas/${path}`);
      const deliveries =
        path === 'materiales'
          ? ([
              [1, 0],
              [1, 1],
            ] as const)
          : ([
              [0.5, 0],
              [0.5, 0.5],
              [1, 1],
            ] as const);
      for (const [quantity, expected] of deliveries) {
        await openIssueMode(page, 'Surtir salida');
        const dialog = page.getByRole('dialog', {
          name: `Surtir salida de ${path} - Folio SAL-001`,
        });
        await expect(dialog.getByRole('columnheader').first()).toHaveCSS('position', 'sticky');
        await expect(dialog.locator('tbody tr').first().locator('td').first()).toHaveCSS(
          'position',
          'sticky',
        );
        await dialog.getByRole('checkbox', { name: `Surtir: ${label}`, exact: true }).check();
        await dialog
          .getByRole('spinbutton', { name: `Cantidad de proyecto: ${label}`, exact: true })
          .fill('250');
        const field = dialog.getByRole('spinbutton', {
          name: `Cantidad a surtir: ${label}`,
          exact: true,
        });
        await expect(field).toHaveAttribute('max', String(2 - expected));
        if (expected === 0) {
          await field.fill('3');
          await dialog.getByRole('button', { name: 'Surtir', exact: true }).click();
          await expect(
            dialog.getByRole('alert').filter({
              hasText: 'no puede superar el saldo pendiente',
            }),
          ).toBeVisible();
          expect(writes).toHaveLength(0);
        }
        await field.fill(String(quantity));
        await expect(dialog.getByRole('cell', { name: '-50.00', exact: true })).toBeVisible();
        await dialog.getByRole('button', { name: 'Surtir', exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(writes.at(-1)!.data.details).toEqual([
          {
            id: issueDetailId,
            isSupplied: true,
            projectConvertedQuantity: 250,
            quantityToSupply: quantity,
            expectedSuppliedQuantity: expected,
          },
        ]);
        if (expected + quantity < 2) {
          await expect(page.getByRole('cell', { name: /^Surtido parcial\b/ })).toBeVisible();
          await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
          const partial = page.getByRole('dialog', { name: /^Consultar salida/ });
          await expect(partial.getByRole('cell', { name: '250.00', exact: true })).toBeVisible();
          await expect(partial.getByRole('cell', { name: '-50.00', exact: true })).toBeVisible();
          await expect(
            partial.getByRole('button', { name: 'Surtir salida', exact: true }),
          ).toBeVisible();
          await partial.getByRole('button', { name: 'Editar', exact: true }).click();
          const header = page.getByRole('dialog', { name: /^Editar salida/ });
          await expect(header.getByLabel('Observaciones', { exact: true })).toBeEditable();
          await expect(header.getByRole('cell', { name: '250.00', exact: true })).toBeVisible();
          await expect(
            header.getByRole('button', { name: 'Eliminar detalle', exact: true }),
          ).toHaveCount(0);
          await header.getByRole('button', { name: 'Regresar', exact: true }).click();
        }
      }
      expect(writes).toHaveLength(deliveries.length);
      await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
      const view = page.getByRole('dialog', { name: /^Consultar salida/ });
      await expect(view.getByRole('button', { name: 'Surtir salida', exact: true })).toHaveCount(0);
      await expect(
        view.getByRole('button', { name: 'Devolver detalle de salida', exact: true }),
      ).toBeVisible();
    },
  );
}

test('salidas: varias áreas autorizadas conservan la selección y una búsqueda no bloquea el selector', async ({
  page,
}) => {
  await mockIssues(page);
  await page.route('**/api/admin/departments?**', (route) => {
    const search = new URL(route.request().url()).searchParams.get('search') ?? '';
    const areas = [
      { id: departmentId, name: 'SISTEMAS' },
      { id: 'router-id', name: 'ROUTER' },
    ];
    return route.fulfill({
      json: pageOf(areas.filter(({ name }) => name.includes(search.toUpperCase()))),
    });
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const area = dialog.getByRole('combobox', { name: 'Área', exact: true });
  await expect(area).toBeEnabled();
  await expect(area).toHaveValue('');
  await area.fill('ROUT');
  await page.getByRole('option', { name: 'ROUTER', exact: true }).click();
  await expect(area).toHaveValue('ROUTER');
  await expect(area).toBeEnabled();
});

for (const [path, label, name] of [
  ['materiales', 'Material', 'Lona'],
  ['consumibles', 'Consumible', 'Lona'],
  ['mermas', 'Merma', 'Sobrante de lona'],
] as const) {
  test(
    `salidas ${path}: edición pendiente, surtido y devolución`,
    { tag: path === 'materiales' ? '@essential' : [] },
    async ({ page }) => {
      const { writes } = await mockIssues(page);
      await page.setViewportSize({ width: 900, height: 844 });
      await page.goto(`/salidas/${path}`);
      const row = page.getByRole('row').filter({
        has: page.getByRole('cell', { name: 'SAL-001', exact: true }),
      });
      const consult = row.getByRole('button', { name: 'Consultar salida', exact: true });
      await expect(consult).toBeVisible();
      await expect(row.getByRole('button')).toHaveCount(1);
      await openIssueMode(page, 'Editar');
      let dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel('Observaciones', { exact: true })).toHaveValue(
        'Captura de solicitud',
      );
      await expect(dialog.getByRole('combobox', { name: label, exact: true })).toBeVisible();
      await dialog.getByRole('button', { name: 'Regresar', exact: true }).click();
      await openIssueMode(page, 'Surtir salida');
      dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('columnheader')).toHaveText(
        path === 'mermas'
          ? [
              label,
              'Medidas',
              'Presentación',
              'Salida',
              'Conversión',
              'Costo máximo unitario',
              'Importes',
              'Surtido registrado',
              'Captura de surtido',
              'Surtir',
              'Base',
              'Altura',
              'Cantidad',
              'Unidad',
              'Monto solicitado',
              'Monto entregado neto',
              'Cantidad surtida',
              'Pendiente de surtir',
              'Cantidad a surtir',
              'Cantidad de proyecto',
              'Diferencia',
            ]
          : [
              label,
              'Medidas',
              'Presentación',
              'Salida',
              'Conversión',
              'Costo máximo unitario',
              'Importes',
              'Cantidad surtida',
              'Pendiente de surtir',
              'Cantidad a surtir',
              'Cantidad de proyecto',
              'Diferencia',
              'Surtir',
              'Base',
              'Altura',
              'Cantidad',
              'Unidad',
              'Monto solicitado',
              'Monto entregado neto',
            ],
      );
      await expect(dialog.locator('.table-frame--fit-columns .v-table__wrapper')).toHaveCSS(
        'overflow-x',
        'auto',
      );
      await expect(dialog.getByLabel('Cliente', { exact: true })).toBeDisabled();
      await dialog.getByRole('checkbox', { name: `Surtir: ${name}`, exact: true }).check();
      await dialog.getByRole('button', { name: 'Surtir', exact: true }).click();
      expect(writes).toHaveLength(0);
      await dialog
        .getByRole('spinbutton', { name: `Cantidad de proyecto: ${name}`, exact: true })
        .fill('180');
      await dialog
        .getByRole('spinbutton', { name: `Cantidad a surtir: ${name}`, exact: true })
        .fill('2');
      await dialog.getByRole('button', { name: 'Surtir', exact: true }).click();
      await expect(dialog).toBeHidden();
      expect(writes[0]!.url.pathname).toMatch(/\/details$/);
      expect(writes[0]!.data).toEqual({
        details: [
          {
            id: issueDetailId,
            isSupplied: true,
            quantityToSupply: 2,
            expectedSuppliedQuantity: 0,
            projectConvertedQuantity: 180,
          },
        ],
      });
      await openIssueMode(page, 'Editar');
      dialog = page.getByRole('dialog');
      await expect(dialog.getByRole('combobox', { name: label, exact: true })).toBeVisible();
      await expect(
        dialog.getByRole('columnheader', { name: 'Cantidad de proyecto', exact: true }),
      ).toBeVisible();
      await dialog.getByLabel('Observaciones', { exact: true }).fill('Nueva nota');
      await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
      await expect(dialog).toBeHidden();
      expect(writes[1]!.url.pathname).not.toMatch(/\/header$/);
      expect(writes[1]!.data).toMatchObject({
        observations: 'Nueva nota',
        details: [],
        removedDetailIds: [],
      });
      await expect(consult).toBeVisible();
      await expect(row.getByRole('button')).toHaveCount(1);
      await consult.click();
      await expect(page.getByRole('dialog').getByRole('columnheader')).toHaveText(
        path === 'mermas'
          ? [
              label,
              'Medidas',
              'Presentación',
              'Salida',
              'Conversión',
              'Costo máximo unitario',
              'Importes',
              'Surtido registrado',
              'Devolución',
              'Estado del detalle',
              'Cantidad de proyecto',
              'Diferencia',
              'Acciones',
              'Base',
              'Altura',
              'Cantidad',
              'Unidad',
              'Monto solicitado',
              'Monto entregado neto',
              'Cantidad surtida',
              'Pendiente de surtir',
              'Cantidad devuelta',
              'Saldo entregado',
            ]
          : [
              label,
              'Medidas',
              'Presentación',
              'Salida',
              'Conversión',
              'Costo máximo unitario',
              'Importes',
              'Cantidad surtida',
              'Pendiente de surtir',
              'Cantidad devuelta',
              'Saldo entregado',
              'Estado del detalle',
              'Cantidad de proyecto',
              'Diferencia',
              'Acciones',
              'Base',
              'Altura',
              'Cantidad',
              'Unidad',
              'Monto solicitado',
              'Monto entregado neto',
            ],
      );
      await page.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
      const returning = page.getByRole('dialog', {
        name: 'Devolver detalle de salida',
        exact: true,
      });
      await expect(returning.locator('[aria-invalid="true"]')).toHaveCount(0);
      await returning.getByLabel('Cantidad a devolver', { exact: true }).fill('3');
      await returning.getByRole('button', { name: 'Devolver', exact: true }).click();
      expect(writes).toHaveLength(2);
      await returning.getByLabel('Cantidad a devolver', { exact: true }).fill('1');
      await returning.getByRole('button', { name: 'Devolver', exact: true }).click();
      await expect(returning).toBeHidden();
      expect(writes[2]!.url.pathname).toMatch(/\/returns$/);
      expect(writes[2]!.data).toEqual({ returnQuantity: 1, observations: '' });
      const totals = page.getByRole('dialog').getByLabel('Totales de salida');
      await expect(totals).toContainText('Total solicitado$20,000.00');
      await expect(totals).toContainText('Total entregado neto$10,000.00');
    },
  );
}

test(
  'salidas: sin permiso de surtido oculta controles; acceso directo sin permiso se rechaza',
  { tag: '@essential' },
  async ({ page }) => {
    const permissions = issuePermissions.filter(
      (p) =>
        !['goods:issue-details-manage', 'issues:auto-supply', 'inventory:costs-read'].includes(p),
    );
    const { writes } = await mockIssues(page, permissions, 'Surtido', 'IMPRESIÓN');
    await page.route('**/api/auth/me', (route) =>
      route.fulfill({
        json: {
          user: { ...user, permissions, organization: { isWarehouse: false, isSystem: false } },
        },
      }),
    );
    await page.goto('/salidas/materiales');
    await expect(page.getByRole('columnheader')).toHaveText([
      'Folio',
      'Solicitud',
      'Proyecto',
      'Cliente',
      'Estado surtido',
      '',
    ]);
    await expect(page.getByRole('button', { name: 'Surtir salida', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Consultar salida', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
    const createDialog = page.getByRole('dialog');
    const assignedArea = createDialog.getByRole('combobox', { name: 'Área', exact: true });
    await expect(assignedArea).toHaveValue('IMPRESIÓN');
    await expect(assignedArea).toBeDisabled();
    await expect(
      createDialog.getByRole('checkbox', { name: 'Surtir al guardar', exact: true }),
    ).toHaveCount(0);
    await createDialog.getByRole('button', { name: 'Regresar', exact: true }).click();
    let departmentReads = 0;
    await page.route('**/api/admin/departments?**', (route) => {
      departmentReads += 1;
      return route.fulfill({
        json: pageOf([
          { id: departmentId, name: 'IMPRESIÓN' },
          { id: 'router-id', name: 'ROUTER' },
        ]),
      });
    });
    await openIssueMode(page, 'Editar');
    const editDialog = page.getByRole('dialog', { name: /^Editar salida de materiales - Folio/ });
    const editArea = editDialog.getByRole('combobox', { name: 'Área', exact: true });
    await expect(editArea).toHaveValue('IMPRESIÓN');
    await expect(editArea).toBeDisabled();
    expect(departmentReads).toBe(0);
    await editDialog.getByRole('button', { name: 'Regresar', exact: true }).click();
    await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
    const view = page.getByRole('dialog');
    await expect(view.getByRole('columnheader', { name: 'Pendiente de surtir' })).toBeVisible();
    await expect(view.getByRole('columnheader', { name: 'Costo máximo unitario' })).toHaveCount(0);
    await expect(view.getByRole('button', { name: 'Devolver detalle de salida' })).toHaveCount(0);
    await expect(view.getByLabel('Totales de salida')).toHaveCount(0);
    await view.getByRole('button', { name: 'Regresar', exact: true }).click();
    expect(writes).toHaveLength(0);
    await mockIssues(page, ['materials:read']);
    await page.goto('/salidas/materiales');
    await expect(page).toHaveURL(/sin-permiso/);
  },
);

test('salidas: un botón edita el encabezado y agrega o quita partidas sin surtir', async ({
  page,
}) => {
  const { writes, docs } = await mockIssues(page, undefined, 'Surtido');
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
  const consultation = page.getByRole('dialog', { name: /^Consultar salida/ });
  const edit = consultation.getByRole('button', { name: 'Editar', exact: true });
  await expect(edit).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(edit).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 720 });
  await edit.press('Enter');

  const dialog = page.getByRole('dialog', { name: /^Editar salida/ });
  await expect(dialog.getByRole('row').getByText('Surtido', { exact: true })).toBeVisible();
  const remove = dialog.getByRole('button', { name: 'Eliminar detalle', exact: true });
  await expect(remove).toHaveCount(0);
  await dialog.getByLabel('Observaciones', { exact: true }).fill('Se agregó otra partida');
  await dialog.getByRole('combobox', { name: 'Material', exact: true }).click();
  await page.getByRole('option').filter({ hasText: 'Lona' }).click();
  await dialog.getByLabel('Cantidad', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(remove).toHaveCount(1);
  const draft = dialog.getByRole('row', { name: 'Agregar detalle', exact: true });
  await draft.getByRole('spinbutton', { name: 'Cantidad', exact: true }).fill('0');
  await draft.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(draft.getByText(/^La cantidad debe/)).toBeVisible();
  expect(writes).toHaveLength(0);
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes).toHaveLength(1);
  expect(writes[0]!.method).toBe('PATCH');
  expect(writes[0]!.data).toMatchObject({
    observations: 'Se agregó otra partida',
    details: [{ materialId: ids.material, supplierId: ids.supplier, quantity: 1 }],
    removedDetailIds: [],
    expectedUpdatedAt: docs.materials.updatedAt,
  });

  const pending = docs.materials.details.find((detail) => !detail.isSupplied)!;
  await openIssueMode(page, 'Editar');
  await expect(remove).toHaveCount(1);
  await remove.click();
  await expect(remove).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes[1]!.data).toMatchObject({ details: [], removedDetailIds: [pending.id] });
  await expect(page.getByRole('cell', { name: /^Surtido Sin devolución$/ })).toBeVisible();
});

test('salidas: el proveedor externo aparece una vez en tabla y fichas', async ({ page }) => {
  const { docs } = await mockIssues(page, externalIssuePermissions);
  const providerName = 'Taller solicitante';
  Object.assign(docs.materials, {
    requesterId: null,
    requesterName: providerName,
    externalIssueProviderId: '11111111-1111-4111-8111-111111111111',
    externalIssueProviderName: providerName,
  });

  await page.goto('/salidas/materiales');
  const row = page.getByRole('row').filter({ hasText: 'SAL-001' });
  await expect(row.getByRole('cell', { name: /Taller solicitante/ })).toHaveCount(1);
  await expect(row.getByRole('cell', { name: 'SISTEMAS', exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const card = page.getByRole('article').filter({ hasText: 'SAL-001' });
  await expect(card.getByText(providerName)).toHaveCount(1);
  await expect(card.getByText('SISTEMAS', { exact: true })).toBeVisible();
});

test('salidas: filtra proveedores por área y usa al proveedor como solicitante', async ({
  page,
}) => {
  const { writes } = await mockIssues(page, externalIssuePermissions);
  const providerId = '11111111-1111-4111-8111-111111111111';
  const otherDepartment = '22222222-2222-4222-8222-222222222222';
  await page.route('**/api/admin/departments?**', (route) =>
    route.fulfill({
      json: pageOf([
        { id: departmentId, name: 'SISTEMAS' },
        { id: otherDepartment, name: 'ROUTER' },
      ]),
    }),
  );
  await page.route('**/api/warehouse/issue-external-providers?**', (route) => {
    const area = new URL(route.request().url()).searchParams.get('departmentId');
    return route.fulfill({
      json: pageOf(area === departmentId ? [{ id: providerId, name: 'Taller externo' }] : []),
    });
  });

  await page.goto('/salidas/materiales');
  await openIssueMode(page, 'Editar');
  const dialog = page.getByRole('dialog', { name: /^Editar salida/ });
  const requester = dialog.getByRole('combobox', { name: 'Solicitante', exact: true });
  const provider = dialog.getByRole('combobox', { name: 'Proveedor externo', exact: true });
  await expect(requester).toBeVisible();
  await expect(provider).toHaveCount(0);

  await chooseRequesterType(page, dialog, 'Proveedor externo');
  await expect(requester).toHaveCount(0);
  await chooseOption(page, 'Proveedor externo', 'Taller externo', dialog);
  await chooseRequesterType(page, dialog, 'Persona del área');
  await expect(provider).toHaveCount(0);
  await expect(requester).toHaveValue('');
  await chooseRequesterType(page, dialog, 'Proveedor externo');
  await expect(provider).toHaveValue('');
  await chooseOption(page, 'Proveedor externo', 'Taller externo', dialog);

  await chooseOption(page, 'Área', 'ROUTER', dialog);
  await expect(provider).toHaveValue('');
  await expect(requester).toHaveCount(0);
  await provider.click();
  await expect(page.getByText('No hay resultados.', { exact: true })).toBeVisible();
  await provider.press('Escape');

  await chooseOption(page, 'Área', 'SISTEMAS', dialog);
  await dialog.getByLabel('Número de proyecto', { exact: true }).fill('120010');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(provider).toBeFocused();
  await expect(dialog.getByText(/El proveedor externo es un valor requerido/)).toBeVisible();
  expect(writes).toHaveLength(0);

  await chooseOption(page, 'Proveedor externo', 'Taller externo', dialog);
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes).toHaveLength(1);
  expect(writes[0]!.data).toMatchObject({ externalIssueProviderId: providerId, departmentId });
  expect(writes[0]!.data).not.toHaveProperty('requesterId');
});

test('salidas: registra y selecciona un proveedor externo desde el catálogo vacío', async ({
  page,
}) => {
  const { writes } = await mockIssues(page, externalIssuePermissions);
  const providerId = '11111111-1111-4111-8111-111111111111';
  const providers: Record<string, unknown>[] = [];
  await page.route('**/api/warehouse/issue-external-providers?**', (route) =>
    route.fulfill({ json: pageOf([]) }),
  );
  await page.route('**/api/warehouse/issue-external-providers', async (route) => {
    expect(route.request().method()).toBe('POST');
    const entry = route.request().postDataJSON() as { name: string; departmentId: string };
    providers.push(entry);
    await route.fulfill({
      status: 201,
      json: {
        entry: {
          id: providerId,
          ...entry,
          version: 0,
          isActive: true,
          department: { id: departmentId, name: 'SISTEMAS' },
        },
      },
    });
  });

  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const issue = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  const observations = issue.getByLabel('Observaciones', { exact: true });
  await observations.fill('Entregar a taller');
  await chooseRequesterType(page, issue, 'Proveedor externo');
  const provider = issue.getByRole('combobox', { name: 'Proveedor externo', exact: true });
  await provider.click();
  await page.getByRole('button', { name: 'Registrar proveedor externo', exact: true }).click();

  const registration = page.getByRole('dialog', {
    name: 'Registrar proveedor externo',
    exact: true,
  });
  await expect(registration.getByRole('combobox', { name: 'Área', exact: true })).toBeDisabled();
  await expect(registration.getByRole('combobox', { name: 'Área', exact: true })).toHaveValue(
    'SISTEMAS',
  );
  const name = registration.getByRole('textbox', { name: 'Nombre', exact: true });
  await expect(name).toHaveValue('');
  const save = registration.getByRole('button', { name: 'Guardar', exact: true });
  await expect(save).toBeDisabled();
  await name.fill('Taller externo nuevo');
  await save.click();

  await expect(registration).toBeHidden();
  await expect(provider).toHaveValue('Taller externo nuevo');
  await expect(observations).toHaveValue('Entregar a taller');
  expect(providers).toEqual([{ name: 'Taller externo nuevo', departmentId }]);
  expect(writes).toHaveLength(0);
});

test('salidas: el directorio externo permite editar el área y enfoca el primer error', async ({
  page,
}) => {
  await mockIssues(page, [...externalIssuePermissions, PERMISSIONS.SUPPLIERS_PAGE_VIEW]);
  const providerId = '11111111-1111-4111-8111-111111111111';
  const selectedArea = { id: departmentId, name: 'SISTEMAS' };
  let provider = {
    id: providerId,
    name: 'Proveedor histórico',
    version: 0,
    isActive: true,
    department: null as typeof selectedArea | null,
  };
  await page.route('**/api/warehouse/issue-external-providers?**', (route) =>
    route.fulfill({ json: pageOf([provider]) }),
  );
  const writes: unknown[] = [];
  await page.route(`**/api/warehouse/issue-external-providers/${providerId}`, async (route) => {
    expect(route.request().method()).toBe('PUT');
    writes.push(route.request().postDataJSON());
    provider = { ...provider, department: selectedArea, version: 1 };
    await route.fulfill({ json: { entry: provider } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/salidas/materiales');
  await expect(
    page.getByRole('link', { name: 'Gestionar proveedores externos', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  const nav = page.getByRole('navigation', { name: 'Navegación principal', exact: true });
  const directoryLink = nav.getByRole('link', { name: 'Proveedores externos', exact: true });
  await expect(directoryLink).toHaveCount(0);
  await nav.getByRole('button', { name: 'Directorio comercial', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Proveedores', exact: true })).toHaveAttribute(
    'href',
    '/directorio/proveedores',
  );
  await expect(directoryLink).toHaveAttribute('href', '/directorio/proveedores-externos');
  await directoryLink.click();
  await expect(page).toHaveURL(/directorio\/proveedores-externos$/);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByRole('heading', { name: 'Proveedores externos' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Sin área asignada' })).toBeVisible();
  await page.getByRole('button', { name: 'Editar proveedor externo', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar proveedor externo', exact: true });
  const select = dialog.getByRole('combobox', { name: 'Área', exact: true });
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(select).toBeFocused();
  await expect(dialog.getByText('Seleccione el área.', { exact: true })).toBeVisible();
  expect(writes).toHaveLength(0);

  await chooseOption(page, 'Área', 'SISTEMAS', dialog);
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes).toEqual([
    { name: 'Proveedor histórico', departmentId, isActive: true, expectedVersion: 0 },
  ]);
  await expect(page.getByRole('cell', { name: 'SISTEMAS' })).toBeVisible();
  for (const section of ['salidas', 'catalogos']) {
    await page.goto(`/${section}/proveedores-externos`);
    await expect(page).toHaveURL(/directorio\/proveedores-externos$/);
  }
});

test('salidas: filtros aplicados y Excel; modal usable en móvil', async ({ page }) => {
  const { reads, reports } = await mockIssues(page);
  await page.goto('/salidas/mermas');
  await page.getByLabel('Observaciones contiene:', { exact: true }).fill('captura');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect.poll(() => reads.at(-1)?.searchParams.get('observationsSearch')).toBe('captura');
  await page.getByRole('button', { name: 'Exportar Excel', exact: true }).click();
  const report = page.getByRole('dialog', { name: 'Exportar reporte', exact: true });
  await report
    .getByRole('combobox', { name: 'Alcance del reporte', exact: true })
    .press('ArrowDown');
  await page.getByRole('option', { name: 'Filtros aplicados en la tabla', exact: true }).click();
  await report.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  await expect(report).toBeHidden();
  expect(reports[0]!.searchParams.get('observationsSearch')).toBe('captura');
  expect(reports[0]!.searchParams.has('length')).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de mermas', exact: true });
  await expect(dialog.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath('issues-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });
});

test('salidas: el menú agrupa las tres rutas Vue y conserva navegación compacta', async ({
  page,
}) => {
  await mockIssues(page);
  await page.goto('/salidas/materiales');
  const nav = page.getByRole('navigation', { name: 'Navegación principal', exact: true });
  await nav.getByRole('button', { name: 'Salidas', exact: true }).click();
  for (const [label, path] of [
    ['Materiales', 'materiales'],
    ['Consumibles', 'consumibles'],
    ['Mermas', 'mermas'],
  ])
    await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute(
      'href',
      `/salidas/${path}`,
    );
  await nav.getByRole('link', { name: 'Consumibles', exact: true }).click();
  await expect(page).toHaveURL(/salidas\/consumibles$/);
  await expect(
    page.getByRole('heading', { name: 'Tabla de Salidas de consumibles', exact: true }),
  ).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Proveedores externos', exact: true })).toHaveCount(0);
  await page.screenshot({
    path: test.info().outputPath('issues-desktop.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await page.goto('/directorio/proveedores-externos');
  await expect(page).toHaveURL(/sin-permiso/);
});
