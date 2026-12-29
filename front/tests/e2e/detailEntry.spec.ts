import { test, expect } from '@playwright/test';
import { mockPurchases } from './purchaseFixtures.js';
import { mockIssues, openIssueMode } from './issueFixtures.js';
import { chooseOption } from './warehouseFixtures.js';
import { material, pageOf } from '../fixtures/inventory.js';

test('compras: usa el SKU interno y vincula códigos externos sólo al confirmar la acción', async ({
  page,
}) => {
  const { writes } = await mockPurchases(page);
  const linkedCodes: unknown[] = [];
  await page.route('**/api/warehouse/materials/barcodes', (route) => {
    linkedCodes.push(route.request().postDataJSON());
    return route.fulfill({ json: { code: 'PROV-NUEVO' } });
  });
  await page.route('**/api/warehouse/materials?**', (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (!query.has('barcode')) return route.fallback();

    expect(query.get('catalog')).toBe('true');
    expect(query.get('supplierId')).toBe(material.supplier.id);
    const code = query.get('barcode');
    const found =
      code === material.material.internalSku ||
      code === '000123' ||
      (code === '000' && query.get('barcodePrefix') === 'true');
    return route.fulfill({
      json: pageOf(found ? [{ ...material.material, supplierBarcodes: [{ code: '000123' }] }] : []),
    });
  });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar compra de materiales', exact: true });
  await chooseOption(page, 'Proveedor', 'Proveedor Central', dialog);
  const code = dialog.getByRole('combobox', { name: 'SKU / Código', exact: true });
  await expect(
    dialog.getByRole('columnheader', { name: 'SKU / Código', exact: true }).first(),
  ).toBeVisible();
  await code.fill('000');
  await page.getByRole('option', { name: /000123.*Lona/ }).click();
  const quantity = dialog.getByLabel('Cantidad', { exact: true });
  await expect(quantity).toBeFocused();
  await expect(code).toHaveValue('000123');
  await expect(quantity).toBeEmpty();
  await quantity.fill('1');
  const cost = dialog.getByLabel('Costo por presentación', { exact: true });
  await cost.fill('12');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: '000123', exact: true })).toBeVisible();
  await expect(code).toBeFocused();
  await expect(code).toBeEmpty();

  const link = page.getByRole('dialog', { name: 'Vincular código de proveedor', exact: true });
  const notice = dialog.getByText(
    'Código sin coincidencia. Usa el SKU interno o busca por nombre.',
  );
  const linkAction = dialog.getByRole('button', { name: 'Vincular código', exact: true });
  await code.fill('NX-ART-999999');
  await code.press('Enter');
  await expect(notice).toBeVisible();
  await expect(linkAction).toHaveCount(0);

  await code.fill('ETIQUETA-EMBARQUE');
  await code.press('Enter');
  await expect(notice).toBeVisible();
  await expect(linkAction).toBeVisible();
  await expect(link).toBeHidden();
  expect(linkedCodes).toEqual([]);

  await code.fill(material.material.internalSku);
  await code.press('Enter');
  await expect(quantity).toBeFocused();
  await expect(code).toHaveValue(material.material.internalSku);
  await expect(notice).toBeHidden();
  await expect(linkAction).toHaveCount(0);

  await code.fill('PROV-NUEVO');
  await code.press('Enter');
  await expect(notice).toBeVisible();
  await expect(link).toBeHidden();
  await linkAction.press('Enter');
  await expect(link.getByLabel('Código del proveedor')).toHaveValue('PROV-NUEVO');
  await link.getByRole('combobox', { name: 'Material', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Material' })
    .getByRole('option', { name: /^Lona/ })
    .click();
  await link.getByRole('button', { name: 'Vincular código', exact: true }).click();
  await expect(link).toBeHidden();
  await expect(quantity).toBeFocused();
  await expect(code).toHaveValue('PROV-NUEVO');
  expect(linkedCodes).toEqual([
    { supplierId: material.supplier.id, materialId: material.material.id, code: 'PROV-NUEVO' },
  ]);
  expect(writes).toEqual([]);
});

test('salidas: el SKU interno sincroniza el nombre, el proveedor y la fila', async ({ page }) => {
  const { writes } = await mockIssues(page);
  await page.route('**/api/warehouse/materials?**', (route) => {
    const query = new URL(route.request().url()).searchParams;
    if (!query.has('barcode')) return route.fallback();

    return route.fulfill({
      json: pageOf(query.get('barcode') === material.internalSku ? [material] : []),
    });
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  const code = dialog.getByRole('combobox', { name: 'SKU / Código', exact: true });
  await dialog.getByRole('combobox', { name: 'Material', exact: true }).click();
  await page
    .getByRole('listbox', { name: 'Material' })
    .getByRole('option', { name: /^Lona/ })
    .click();
  await expect(code).toHaveValue(material.internalSku);
  await code.fill('PROV-ERRONEO');
  await code.press('Enter');
  await expect(
    dialog.getByText('No hay un artículo disponible con ese código en esta operación.'),
  ).toBeVisible();
  await code.fill(material.internalSku);
  await code.press('Enter');
  await expect(
    dialog.getByText('Proveedor Central', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  const quantity = dialog.getByLabel('Cantidad', { exact: true });
  await expect(quantity).toBeFocused();
  await expect(quantity).toBeEmpty();
  await quantity.fill('2');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: material.internalSku, exact: true })).toBeVisible();
  await expect(code).toBeFocused();
  await expect(code).toBeEmpty();
  expect(writes).toEqual([]);
});

test('salidas de consumibles: selecciona por artículo y muestra el stock total', async ({
  page,
}) => {
  await mockIssues(page);
  const consumable = {
    id: material.material.id,
    material: {
      ...material.material,
      type: 'CONSUMABLE',
      name: 'Cinta',
      base: null,
      height: null,
      presentation: { name: 'PIEZA' },
    },
    internalSku: 'NX-ART-000020',
    currentStock: '11',
  };
  await page.route('**/api/warehouse/consumables?**', (route) => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get('context')).toBe('issues');
    expect(query.get('onlyInStock')).toBe('true');
    return route.fulfill({
      json: pageOf(
        query.get('search') === 'Cinta' ||
          !query.has('barcode') ||
          query.get('barcode') === consumable.internalSku
          ? [consumable]
          : [],
      ),
    });
  });
  await page.goto('/salidas/consumibles');
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de consumibles', exact: true });
  const field = dialog.getByRole('combobox', { name: 'Consumible', exact: true });
  const code = dialog.getByRole('combobox', { name: 'SKU / Código', exact: true });
  await code.fill('Cinta');
  await expect(page.getByRole('option', { name: /NX-ART-000020.*Cinta/ })).toBeVisible();
  await code.press('Escape');
  await field.click();
  const options = page.getByRole('listbox', { name: 'Consumible' }).getByRole('option');
  await expect(options).toHaveCount(1);
  await expect(options.first()).toHaveText(/Cinta.*Stock: 11 piezas/);
  await options.first().click();
  await expect(code).toHaveValue(consumable.internalSku);
  const quantity = dialog.getByLabel('Cantidad', { exact: true });
  await quantity.fill('3');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await code.fill(consumable.internalSku);
  await code.press('Enter');
  await expect(quantity).toBeFocused();
  await quantity.fill('4');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: 'Cinta', exact: true })).toHaveCount(1);
  await expect(dialog.getByRole('cell', { name: '7', exact: true }).first()).toBeVisible();
});

test(
  'detalles: captura de compra alineada conserva valores al cambiar de móvil a escritorio',
  { tag: '@essential' },
  async ({ page }, info) => {
    await mockPurchases(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compras/materiales');
    await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
    const dialog = page.getByRole('dialog', {
      name: 'Registrar compra de materiales',
      exact: true,
    });
    const observations = dialog.getByRole('textbox', { name: 'Observaciones', exact: true });
    const initialHeight = await observations.evaluate((field) => field.clientHeight);
    const note = Array.from({ length: 8 }, (_, index) => `Observación ${index + 1}`).join('\n');
    await observations.fill(note);
    await expect
      .poll(() => observations.evaluate((field) => field.clientHeight))
      .toBeGreaterThan(initialHeight);
    await expect(observations).toHaveCSS('resize', 'vertical');
    await observations.clear();
    await chooseOption(page, 'Proveedor', 'Proveedor Central', dialog);
    await chooseOption(page, 'Material', 'Lona · 2 × 50 · ROLLO', dialog);
    await dialog.getByLabel('Cantidad', { exact: true }).fill('1.5');
    await dialog.getByLabel('Costo por presentación', { exact: true }).fill('12');
    await expect(dialog.getByRole('row', { name: 'Agregar detalle', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath('compra-mobile.png') });
    await page.setViewportSize({ width: 1440, height: 1000 });
    const row = dialog.getByRole('row', { name: 'Agregar detalle', exact: true });
    for (const [field, header] of [
      ['SKU / Código', 'SKU / Código'],
      ['Material', 'Material'],
      ['Cantidad', 'Compra'],
      ['Costo por presentación', 'Costo por presentación'],
    ] as const) {
      const cell = row.getByRole('cell').filter({
        has: page.getByRole(
          field === 'Material' || field === 'SKU / Código' ? 'combobox' : 'spinbutton',
          {
            name: field,
            exact: true,
          },
        ),
      });
      const column = dialog.getByRole('columnheader', { name: header, exact: true });
      const [cellBox, headerBox] = await Promise.all([cell.boundingBox(), column.boundingBox()]);
      expect(cellBox).not.toBeNull();
      expect(headerBox).not.toBeNull();
      expect(Math.abs(cellBox!.x - headerBox!.x)).toBeLessThan(2);
      expect(Math.abs(cellBox!.width - headerBox!.width)).toBeLessThan(2);
    }
    await expect(dialog.getByLabel('Cantidad', { exact: true })).toHaveValue('1.5');
    await expect(dialog.getByLabel('Costo por presentación', { exact: true })).toHaveValue('12');
    await page.screenshot({ path: info.outputPath('compra-desktop.png') });
    await observations.scrollIntoViewIfNeeded();
    const box = (await observations.boundingBox())!;
    const handleX = box.x + box.width - 4;
    const handleY = box.y + box.height - 4;
    await page.mouse.move(handleX, handleY);
    await page.mouse.down();
    await page.mouse.move(handleX, handleY + 64, { steps: 5 });
    await page.mouse.up();
    await expect
      .poll(() => observations.evaluate((field) => field.getBoundingClientRect().height))
      .toBeGreaterThan(box.height);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(dialog.getByRole('combobox', { name: 'Material', exact: true })).toHaveValue(
      'Lona · 2 × 50 · ROLLO',
    );
    await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(dialog.getByText('Lona', { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(dialog.getByText(/^Proveedor:/)).toHaveCount(0);
  },
);

test('una salida nueva agrega materiales sin stock y refresca el selector', async ({ page }) => {
  await mockIssues(page);
  await page.clock.install();
  let currentStock = '10';
  await page.route('**/api/warehouse/materials?**', (route) => {
    const onlyInStock = new URL(route.request().url()).searchParams.get('onlyInStock') === 'true';
    const exhausted = {
      ...material,
      id: '99999999-9999-4999-8999-999999999997',
      currentStock: '0',
      material: {
        ...material.material,
        id: '99999999-9999-4999-8999-999999999996',
        name: 'Lona agotada',
      },
    };
    const offer = { ...material, currentStock };
    return route.fulfill({ json: pageOf(onlyInStock ? [offer] : [offer, exhausted]) });
  });
  await page.goto('/salidas/materiales');
  const lookup = page.waitForRequest((request) =>
    new URL(request.url()).pathname.endsWith('/api/warehouse/materials'),
  );
  await page.getByRole('button', { name: 'Nueva salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar salida de materiales', exact: true });
  const field = dialog.getByRole('combobox', { name: 'Material', exact: true });
  await field.click();
  expect(new URL((await lookup).url()).searchParams.get('onlyInStock')).toBeNull();
  const options = page.getByRole('listbox', { name: 'Material' }).getByRole('option');
  const lona = options.filter({ hasText: 'Lona · 2 × 50 · ROLLO' });
  const exhausted = options.filter({ hasText: 'Lona agotada' });
  await expect(lona.getByText('Proveedor: Proveedor Central', { exact: false })).toBeVisible();
  await expect(lona.getByText('Stock: 10 rollos', { exact: true })).toBeVisible();
  await expect(exhausted.getByText('Stock: 0 rollos', { exact: true })).toBeVisible();
  await expect(lona.locator('.issue-stock-option__row')).toHaveCSS('display', 'flex');
  await expect(lona.locator('.v-list-item-subtitle')).toHaveCount(0);
  currentStock = '7';
  await page.clock.fastForward(30_000);
  await expect(lona.getByText('Stock: 7 rollos', { exact: true })).toBeVisible();
  await lona.click();
  await expect(dialog.getByText('Lona', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(dialog.getByText(/Stock:/)).toHaveCount(0);

  await dialog.getByLabel('Cantidad', { exact: true }).fill('2');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(dialog.getByRole('cell', { name: /^Lona/ }).filter({ visible: true })).toBeVisible();
  currentStock = '3';
  await field.click();
  await expect(lona.getByText('Stock: 3 rollos', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('cell', { name: /^Lona/ }).filter({ visible: true })).toBeVisible();
  await expect(exhausted.getByText('Stock: 0 rollos', { exact: true })).toBeVisible();
  await exhausted.click();
  await dialog.getByLabel('Cantidad', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(
    dialog.getByRole('cell', { name: /^Lona agotada/ }).filter({ visible: true }),
  ).toBeVisible();
});

test('edición agrega materiales sin stock y distingue proveedores', async ({ page }, info) => {
  await mockIssues(page);
  const otherSupplier = '99999999-9999-4999-8999-999999999998';
  await page.route('**/api/warehouse/materials?**', (route) => {
    expect(new URL(route.request().url()).searchParams.get('onlyInStock')).toBeNull();
    return route.fulfill({
      json: pageOf([
        material,
        {
          ...material,
          id: '99999999-9999-4999-8999-999999999997',
          currentStock: '0',
          supplier: { id: otherSupplier, tradeName: 'Proveedor Alterno' },
        },
      ]),
    });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/salidas/materiales');
  await openIssueMode(page, 'Editar');
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByText('Proveedor Central', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Material', exact: true }).click();
  const alternate = page.getByRole('option', { name: /Lona.*Proveedor Alterno/ });
  await expect(alternate.getByText('Stock: 0 rollos', { exact: true })).toBeVisible();
  await alternate.click();
  await dialog.getByLabel('Cantidad', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
  await expect(
    dialog.getByText('Proveedor Alterno', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('salida-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    dialog.getByText('Proveedor Central', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await expect(
    dialog.getByText('Proveedor Alterno', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: info.outputPath('salida-mobile.png') });
});
