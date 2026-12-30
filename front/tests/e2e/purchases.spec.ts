import { expect, test } from '@playwright/test';
import { acknowledgeFormError } from '../helpers/formFeedback.js';
import { chooseOption } from './warehouseFixtures.js';
import { mockPurchases } from './purchaseFixtures.js';
import { ids, pageOf } from '../fixtures/inventory.js';
import { personData, supplierData } from '../fixtures/records.js';
import { purchaseItem } from '../fixtures/purchases.js';

test('compras: reanuda el borrador y recupera un guardado incierto con la misma clave', async ({
  page,
}) => {
  const { writes } = await mockPurchases(page);
  const submissions: { key: string | undefined; data: unknown }[] = [];
  await page.route('**/api/warehouse/goods-receipts/materials', (route) => {
    const request = route.request();
    if (request.method() !== 'POST') return route.fallback();

    submissions.push({
      key: request.headers()['idempotency-key'],
      data: request.postDataJSON(),
    });
    if (submissions.length === 1) return route.fulfill({ status: 502, json: {} });

    return route.fallback();
  });
  await page.goto('/compras/materiales');
  const open = page.getByRole('button', { name: 'Nueva compra', exact: true });
  const editor = page.getByRole('dialog', { name: 'Registrar compra de materiales', exact: true });
  const quantity = editor.getByLabel('Cantidad', { exact: true });
  const cost = editor.getByLabel('Costo por presentación', { exact: true });
  const chooseMaterial = () => chooseOption(page, 'Material', 'Lona · 2 × 50 · ROLLO', editor);
  const add = editor.getByRole('button', { name: 'Agregar', exact: true });
  await open.click();
  await chooseOption(page, 'Proveedor', supplierData.tradeName, editor);
  await chooseOption(page, 'Persona que recibe', personData.fullName, editor);
  await editor.getByRole('radio', { name: 'Remisión', exact: true }).check();
  await chooseMaterial();
  await expect(quantity).toBeFocused();
  await quantity.fill('1');
  await add.click();
  await expect(cost).toBeFocused();
  await cost.fill('100');
  await add.click();
  await expect(editor.getByRole('combobox', { name: 'Material', exact: true })).toBeFocused();
  await chooseMaterial();
  await quantity.fill('2');
  await editor.getByRole('button', { name: 'Cerrar formulario' }).click();
  await expect(editor).toBeHidden();
  await page.reload();
  await open.click();
  await page.getByRole('button', { name: 'Continuar borrador', exact: true }).click();
  await expect(editor.getByRole('cell', { name: 'Lona', exact: true })).toHaveCount(1);
  await expect(quantity).toHaveValue('2');
  await expect(
    editor.getByRole('combobox', { name: 'Persona que recibe', exact: true }),
  ).toHaveValue(personData.fullName);
  await cost.fill('110');
  await add.click();
  await editor.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect.poll(() => submissions.length).toBe(1);

  // Una pestaña nueva no hereda el almacenamiento de sesión.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await open.click();
  const pending = page.getByRole('dialog', { name: 'Guardado pendiente', exact: true });
  await expect(pending).toBeVisible();
  await pending.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Recuperar guardado', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Recuperar guardado', exact: true })).toBeHidden();
  expect(submissions).toHaveLength(2);
  expect(submissions[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  expect(submissions[1]).toEqual(submissions[0]);
  expect(writes).toHaveLength(1);
  await open.click();
  await expect(editor).toBeVisible();
  await expect(editor.getByRole('cell', { name: 'Lona', exact: true })).toHaveCount(0);
});

test('compras: muestra el nombre completo del proveedor en alta y consulta', async ({ page }) => {
  const { document } = await mockPurchases(page);
  const name = 'Comercializadora de Materiales y Suministros Industriales del Centro de México';
  document.supplierName = name;
  await page.route('**/api/warehouse/suppliers?**', (route) =>
    route.fulfill({ json: pageOf([{ ...supplierData, tradeName: name }]) }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Registrar compra de materiales', exact: true });
  const supplier = editor.getByRole('combobox', { name: 'Proveedor', exact: true });
  await supplier.click();
  await page.getByRole('option', { name, exact: true }).click();

  const selection = editor.locator('.v-autocomplete__selection').filter({ hasText: name });
  await expect(selection).toHaveCSS('opacity', '1');
  const geometry = await selection.evaluate((element) => {
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(element.querySelector('.v-autocomplete__selection-text')!);
    const text = range.getBoundingClientRect();
    const field = element.closest('.v-field')!.getBoundingClientRect();
    return {
      lines: range.getClientRects().length,
      fits: text.bottom <= field.bottom && text.right <= field.right,
    };
  });
  expect(geometry.lines).toBeGreaterThan(1);
  expect(geometry.fits).toBe(true);
  await supplier.fill('Suministros');
  await expect(supplier).toHaveValue('Suministros');
  await editor.getByRole('button', { name: 'Regresar', exact: true }).click();

  await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
  const detail = page.getByRole('dialog', {
    name: 'Consultar compra de materiales - Folio COM-001',
    exact: true,
  });
  const field = detail.getByRole('textbox', { name: 'Proveedor', exact: true });
  await expect(field).toHaveValue(name);
  await expect(field).toHaveAttribute('readonly');
  await expect(field).toHaveAttribute('tabindex', '-1');
  await field.click();
  await page.keyboard.press('ControlOrMeta+a');
  expect(
    await field.evaluate((input: HTMLTextAreaElement) =>
      input.value.slice(input.selectionStart, input.selectionEnd),
    ),
  ).toBe(name);
  expect(
    await field.evaluate((element) => {
      const fieldStyle = getComputedStyle(element);
      return (
        element.clientHeight >
          parseFloat(fieldStyle.lineHeight) +
            parseFloat(fieldStyle.paddingTop) +
            parseFloat(fieldStyle.paddingBottom) &&
        element.scrollHeight <= element.clientHeight + 1 &&
        element.scrollWidth <= element.clientWidth
      );
    }),
  ).toBe(true);
});

test('compras: usa fichas en móvil y tabla desplazable desde 600 px', async ({ page }) => {
  await mockPurchases(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();

  const dialog = page.getByRole('dialog', {
    name: 'Consultar compra de materiales - Folio COM-001',
    exact: true,
  });
  const details = dialog.locator('.responsive-table-cards');
  await expect(details).toBeVisible();
  await expect(details.locator('dt', { hasText: 'Compra' })).toBeVisible();
  await expect(details.getByText('Lona', { exact: true })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Corregir detalle', exact: true })).toHaveClass(
    /bg-filter-action/,
  );
  await expect(details.getByRole('button', { name: 'Cancelar detalle', exact: true })).toHaveClass(
    /bg-error/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.setViewportSize({ width: 599, height: 844 });
  await expect(details).toBeVisible();
  await expect(dialog.locator('.table-frame--fit-columns .v-table__wrapper')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(599);

  await page.setViewportSize({ width: 600, height: 844 });
  const table = dialog.locator('.table-frame--fit-columns .v-table__wrapper');
  await expect(table).toBeVisible();
  await expect(details).toBeHidden();
  await expect(dialog.getByRole('table')).toBeVisible();
  await expect(table).toHaveCSS('overflow-x', 'auto');
  await expect(dialog.getByRole('button', { name: 'Desplazar tabla a la derecha' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(600);
});

test('compras: corregir PIEZA valida cantidad entera y límite sin cerrar la consulta tras guardar', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const { writes, document } = await mockPurchases(page);
  document.details[0]!.material.presentation.name = 'PIEZA';
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
  const main = page.getByRole('dialog', {
    name: 'Consultar compra de materiales - Folio COM-001',
    exact: true,
  });
  await main.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
  const detail = page.getByRole('dialog', { name: 'Corregir detalle de compra', exact: true });
  const quantity = detail.getByLabel('Cantidad correcta', { exact: true });
  await expect(quantity).toHaveAttribute('step', '1');
  await expect(quantity).toHaveAttribute('max', '2');
  await quantity.fill('1.5');
  await detail.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
  await expect(
    detail.getByText(/Las cantidades con presentación PIEZA deben ser enteras/),
  ).toBeVisible();
  await quantity.fill('3');
  await detail.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
  await expect(detail.getByText(/no exceder la cantidad registrada/)).toBeVisible();
  expect(writes).toHaveLength(0);
  await quantity.fill('1');
  await detail.getByLabel('Costo por presentación correcto', { exact: true }).fill('1.25');
  await detail.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
  await page
    .getByRole('dialog', { name: '¿Corregir detalle de compra?', exact: true })
    .getByRole('button', { name: 'Corregir detalle', exact: true })
    .click();
  await expect(detail).toBeHidden();
  await expect(main).toBeVisible();
  await expect(main.getByLabel('Totales de compra')).toContainText('$1.45');
  expect(writes).toHaveLength(1);
  expect(writes[0]!.data).toEqual({ quantity: 1, costPerUnitType: 1.25 });
  await main.getByLabel('Totales de compra').scrollIntoViewIfNeeded();
  await main.screenshot({
    path: test.info().outputPath('piece-correction-confirmed.png'),
    animations: 'disabled',
  });
});

for (const [path, title, item] of [
  ['materiales', 'materiales', 'Material'],
  ['consumibles', 'consumibles', 'Consumible'],
]) {
  test(
    `compras ${path}: alta con detalles, validación diferida y payload sin totales`,
    { tag: path === 'materiales' ? '@essential' : [] },
    async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.addInitScript(() => {
        Object.defineProperty(crypto, 'randomUUID', { value: undefined });
      });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const { writes } = await mockPurchases(page);
      await page.goto(`/compras/${path}`);
      await expect(
        page.getByRole('heading', { name: `Tabla de Compras de ${title}`, exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: `Registrar compra de ${path}`, exact: true });
      await expect(dialog.locator('[aria-invalid="true"]')).toHaveCount(0);
      const prerequisite = dialog.getByText(
        'Selecciona primero un proveedor para agregar detalles.',
        { exact: true },
      );
      await expect(prerequisite).toBeVisible();
      await dialog.getByLabel('Número de Factura', { exact: true }).fill('F'.repeat(51));
      await expect(dialog.getByLabel('Número de Factura', { exact: true })).toHaveValue(
        'F'.repeat(50),
      );
      for (const label of ['Proveedor', 'Persona que recibe']) {
        const select = dialog.getByRole('combobox', { name: label, exact: true });
        await expect(select).toHaveAttribute('autocomplete', 'off');
        expect(await select.evaluate((input) => (input as HTMLInputElement).form)).toBeNull();
      }
      await dialog.getByLabel('Observaciones', { exact: true }).fill('A'.repeat(501));
      await expect(dialog.getByLabel('Observaciones', { exact: true })).toHaveValue(
        'A'.repeat(500),
      );
      await dialog.getByLabel('Observaciones', { exact: true }).fill('');
      await dialog.getByRole('combobox', { name: 'Proveedor', exact: true }).click();
      await page.getByRole('option', { name: 'Proveedor Central', exact: true }).click();
      await expect(prerequisite).toBeHidden();
      await dialog.getByRole('combobox', { name: 'Persona que recibe', exact: true }).click();
      await page.getByRole('option', { name: personData.fullName, exact: true }).click();
      await dialog.getByRole('radio', { name: 'Remisión', exact: true }).check();
      const article = dialog.getByRole('combobox', { name: item, exact: true });
      const quantity = dialog.getByLabel('Cantidad', { exact: true });
      const cost = dialog.getByLabel('Costo por presentación', { exact: true });
      const presentation = dialog.getByLabel('Presentación', { exact: true });
      const totalCost = dialog.getByRole('checkbox', {
        name: 'Usar el costo por presentación como costo total',
        exact: true,
      });
      const add = dialog.getByRole('button', { name: 'Agregar', exact: true });
      const detailControls = [quantity, cost, presentation, totalCost, add];
      await expect(article).toHaveAttribute('autocomplete', 'off');
      await expect(article).toBeEnabled();
      for (const control of detailControls) await expect(control).toBeDisabled();
      await article.click();
      await page.getByRole('option', { name: 'Lona · 2 × 50 · ROLLO', exact: true }).click();
      for (const control of detailControls) await expect(control).toBeEnabled();
      await expect(presentation).toHaveValue('ROLLO');
      await expect(presentation).toHaveAttribute('readonly', '');
      await dialog.getByRole('button', { name: `Clear ${item}`, exact: true }).click();
      for (const control of detailControls) await expect(control).toBeDisabled();
      await article.click();
      await page.getByRole('option', { name: 'Lona · 2 × 50 · ROLLO', exact: true }).click();
      await quantity.fill('2');
      await cost.fill('100');
      await expect(dialog.getByRole('combobox', { name: 'Proveedor', exact: true })).toHaveValue(
        'Proveedor Central',
      );
      await expect(
        dialog.getByRole('combobox', { name: 'Persona que recibe', exact: true }),
      ).toHaveValue(personData.fullName);
      await add.click();
      await expect(article).toBeFocused();
      await expect(presentation).toHaveValue('');
      for (const control of detailControls) await expect(control).toBeDisabled();
      const materialCell = dialog.getByRole('cell', { name: 'Lona', exact: true });
      await expect(materialCell).toBeVisible();
      await expect(dialog.getByRole('columnheader', { name: item, exact: true })).toHaveCSS(
        'position',
        'sticky',
      );
      await expect(materialCell).toHaveCSS('position', 'sticky');
      await expect(dialog.getByRole('columnheader')).toHaveText([
        'SKU / Código',
        item,
        'Medidas',
        'Presentación',
        'Compra',
        'Costo por presentación',
        'Alcance del costo',
        'Conversión',
        'Importes',
        'Acciones',
        'Base',
        'Altura',
        'Cantidad',
        'Unidad',
        'Monto s/ IVA',
        'Monto c/ IVA',
      ]);
      const costHeader = dialog.getByRole('columnheader', {
        name: 'Costo por presentación',
        exact: true,
      });
      expect(
        await costHeader.locator('.v-data-table-header__content > span').evaluate((title) => {
          const range = document.createRange();
          range.selectNodeContents(title);
          return range.getClientRects().length;
        }),
      ).toBe(2);
      const costField = dialog.getByRole('spinbutton', { name: 'Costo por presentación' });
      expect((await costField.boundingBox())!.width).toBeLessThanOrEqual(144);
      await expect(
        dialog.getByRole('columnheader', { name: 'Medidas', exact: true }),
      ).toHaveAttribute('colspan', '2');
      await expect(
        dialog.getByRole('columnheader', { name: 'Conversión', exact: true }),
      ).toHaveAttribute('colspan', '2');
      await expect(dialog.getByLabel('Totales de compra')).toContainText('$232');
      expect(writes).toHaveLength(0);
      const saving = page.waitForRequest(
        (request) => request.method() === 'POST' && request.url().includes('/goods-receipts/'),
      );
      await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
      expect((await saving).headers()['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/);
      await expect(dialog).toBeHidden();
      await expect(
        page.getByText('¡Entrada de mercancía creada exitosamente! Folio COM-001.', {
          exact: true,
        }),
      ).toBeVisible();
      expect(writes).toHaveLength(1);
      expect(writes[0]!.data).toMatchObject({
        supplierId: ids.supplier,
        receivedById: personData.id,
        isInvoiced: false,
        details: [{ materialId: ids.material, quantity: 2, costPerUnitType: 100 }],
      });
      expect(writes[0]!.data).not.toHaveProperty('invoice');
      expect(writes[0]!.data).not.toHaveProperty('totalGrossPurchaseAmount');
      expect(errors).toEqual([]);
    },
  );

  test(`compras ${path}: sólo las partidas activas muestran acciones`, async ({ page }) => {
    const { writes } = await mockPurchases(page, undefined, 'mixed');
    await page.goto(`/compras/${path}`);
    await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
    const dialog = page.getByRole('dialog', {
      name: `Consultar compra de ${path} - Folio COM-001`,
      exact: true,
    });
    const canceled = dialog.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Lona Cancelado', exact: true }),
    });
    await expect(canceled).toBeVisible();
    await expect(canceled.getByRole('button')).toHaveCount(0);
    const active = dialog.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Lona', exact: true }),
    });
    await expect(
      active.getByRole('button', { name: 'Corregir detalle', exact: true }),
    ).toBeEnabled();
    await expect(
      active.getByRole('button', { name: 'Cancelar detalle', exact: true }),
    ).toBeEnabled();
    expect(writes).toHaveLength(0);
  });
}

test('compras: edición de encabezado conserva proveedor, observaciones y detalles existentes', async ({
  page,
}) => {
  const { writes } = await mockPurchases(page);
  await page.goto('/compras/materiales');
  const row = page.getByRole('row').filter({
    has: page.getByRole('cell', { name: 'COM-001', exact: true }),
  });
  await expect
    .poll(() =>
      row
        .getByRole('button')
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label'))),
    )
    .toEqual(['Consultar compra']);
  await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
  await page
    .getByRole('dialog', { name: /^Consultar compra/ })
    .getByRole('button', { name: 'Editar compra', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Editar compra de materiales - Folio COM-001',
    exact: true,
  });
  await expect(
    dialog.getByRole('button', { name: 'Volver a cargar compra', exact: true }),
  ).toHaveCount(0);
  const supplierField = dialog.getByLabel('Proveedor', { exact: true });
  await expect(supplierField).toHaveAttribute('readonly', '');
  await expect(supplierField).toHaveAttribute('tabindex', '-1');
  const receiver = dialog.getByRole('combobox', { name: 'Persona que recibe' });
  await receiver.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(supplierField).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(receiver).toBeFocused();
  await expect(dialog.getByLabel('Observaciones', { exact: true })).toHaveValue(
    'Conservar esta observación',
  );
  await expect(dialog.getByLabel('Fecha y hora de recepción:', { exact: true })).toHaveValue(
    '2026-10-22T12:30',
  );
  await expect(dialog.getByText('22/10/2026 12:30', { exact: true })).toBeVisible();
  await dialog.getByLabel('Observaciones', { exact: true }).fill('Encabezado actualizado');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes).toHaveLength(1);
  expect(writes[0]!.method).toBe('PATCH');
  expect(writes[0]!.data).toMatchObject({
    supplierId: ids.supplier,
    observations: 'Encabezado actualizado',
  });
  expect(writes[0]!.data).not.toHaveProperty('details');
});

test('compras: rechazar una edición conserva captura y exige otro envío explícito', async ({
  page,
}) => {
  const { writes } = await mockPurchases(page);
  let attempts = 0;
  await page.route('**/api/warehouse/goods-receipts/materials/*', (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    ++attempts;
    if (attempts > 1) return route.fallback();
    return route.fulfill({ status: 409, json: { code: 'GOODS_RECEIPT_INVOICE_ALREADY_EXISTS' } });
  });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
  await page
    .getByRole('dialog', { name: /^Consultar compra/ })
    .getByRole('button', { name: 'Editar compra', exact: true })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Editar compra de materiales - Folio COM-001',
    exact: true,
  });
  await dialog.getByLabel('Observaciones', { exact: true }).fill('Conservar mi captura');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await acknowledgeFormError(page, /factura/i);
  await expect(dialog.getByLabel('Observaciones', { exact: true })).toHaveValue(
    'Conservar mi captura',
  );
  await expect(dialog.getByRole('cell', { name: 'Lona', exact: true })).toBeVisible();
  expect(attempts).toBe(1);
  expect(writes).toHaveLength(0);
  await dialog.getByLabel('Número de Factura', { exact: true }).fill('FAC-OTRA');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(attempts).toBe(2);
  expect(writes).toHaveLength(1);
  expect(writes[0]!.data?.observations).toBe('Conservar mi captura');
});

test(
  'compras: consulta, corrección y cancelación explícita conservan el historial',
  { tag: '@essential' },
  async ({ page }) => {
    const { writes, reads } = await mockPurchases(page);
    await page.goto('/compras/materiales');
    await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
    const dialog = page.getByRole('dialog', {
      name: 'Consultar compra de materiales - Folio COM-001',
      exact: true,
    });
    await expect(dialog.getByRole('button', { name: 'Guardar', exact: true })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
    const correction = page.getByRole('dialog', {
      name: 'Corregir detalle de compra',
      exact: true,
    });
    await expect(correction.getByRole('alert')).toHaveCount(0);
    await correction.getByLabel('Cantidad correcta', { exact: true }).fill('1');
    await expect(correction.getByLabel('Nuevos totales estimados')).toContainText('$116');
    await correction.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
    const confirmation = page.getByRole('dialog', {
      name: '¿Corregir detalle de compra?',
      exact: true,
    });
    expect(writes).toHaveLength(0);
    await confirmation.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(correction).toBeVisible();
    expect(writes).toHaveLength(0);
    await correction.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
    await confirmation.getByRole('button', { name: 'Corregir detalle', exact: true }).click();
    await expect(correction).toBeHidden();
    await expect(
      page.getByText('¡Compra actualizada exitosamente!', { exact: true }),
    ).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Totales de compra')).toContainText('$116');
    expect(writes[0]!.url.pathname).toMatch(/\/details\/.*\/corrections$/);
    expect(writes[0]!.data).toEqual({ quantity: 1, costPerUnitType: 100 });
    await dialog.getByRole('button', { name: 'Cancelar detalle', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: '¿Cancelar detalle de compra?', exact: true });
    expect(writes).toHaveLength(1);
    await confirm.getByRole('button', { name: 'Cancelar', exact: true }).click();
    expect(writes).toHaveLength(1);
    await dialog.getByRole('button', { name: 'Cancelar detalle', exact: true }).click();
    await confirm.getByRole('button', { name: 'Cancelar detalle', exact: true }).click();
    await expect(dialog.getByRole('cell', { name: 'Lona Cancelado', exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Totales de compra')).toContainText('$100.00');
    await expect(dialog.getByLabel('Totales de compra')).toContainText('$116.00');
    expect(writes).toHaveLength(2);
    expect(writes[1]!.data).toBeNull();
    const canceled = dialog.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'Lona Cancelado', exact: true }),
    });
    await expect(canceled.getByRole('button')).toHaveCount(0);
    expect(reads.filter((url) => !url.search)).toHaveLength(3);
  },
);

test('compras: filtros aplicados, paginación y reporte filtrado sin límites', async ({ page }) => {
  const { reads, reports } = await mockPurchases(page);
  await page.goto('/compras/consumibles');
  await page
    .getByRole('textbox', { name: 'Buscar por Folio o N° Factura', exact: true })
    .fill('aplicado');
  await page.getByLabel('Fecha de inicio', { exact: true }).fill('2026-10-01');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByText('01/10/2026', { exact: true })).toBeVisible();
  await expect.poll(() => reads.at(-1)?.searchParams.get('search')).toBe('aplicado');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'COM-011', exact: true })).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Buscar por Folio o N° Factura', exact: true })
    .fill('borrador');
  await page.getByRole('button', { name: 'Exportar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exportar reporte', exact: true });
  await dialog
    .getByRole('combobox', { name: 'Alcance del reporte', exact: true })
    .press('ArrowDown');
  await page.getByRole('option', { name: 'Filtros aplicados en la tabla', exact: true }).click();
  const pending = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  await pending;
  expect(reports[0]!.searchParams.get('search')).toBe('aplicado');
  expect(reports[0]!.searchParams.get('startDate')).toBe('2026-10-01');
  expect(reports[0]!.searchParams.has('start')).toBe(false);
});

test('compras: el reporte valida el mes en el campo y conserva el alcance tras un error', async ({
  page,
}) => {
  await mockPurchases(page);
  let available = false;
  let attempts = 0;
  await page.route('**/api/warehouse/reports/goods-receipts/**', (route) => {
    attempts++;
    return available
      ? route.fallback()
      : route.fulfill({ status: 503, json: { code: 'SERVER_ERROR' } });
  });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Exportar Excel', exact: true }).click();
  const report = page.getByRole('dialog', { name: 'Exportar reporte', exact: true });
  await report
    .getByRole('combobox', { name: 'Alcance del reporte', exact: true })
    .press('ArrowDown');
  await page.getByRole('option', { name: 'Mes específico', exact: true }).click();
  await report.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  await expect(
    report.getByText('Selecciona un mes válido para el reporte.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(attempts).toBe(0);
  await report.getByLabel('Mes del reporte', { exact: true }).fill('2026-10');
  await report.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  await acknowledgeFormError(page, 'No se pudo completar');
  await expect(report.getByLabel('Mes del reporte', { exact: true })).toHaveValue('2026-10');
  await expect(report.getByText('10/2026', { exact: true })).toBeVisible();
  expect(attempts).toBe(3);
  available = true;
  const download = page.waitForEvent('download');
  await report.getByRole('button', { name: 'Descargar Excel', exact: true }).click();
  await download;
  await expect(report).toBeHidden();
  expect(attempts).toBe(4);
});

test('compras: altas rápidas reutilizan editores y seleccionan registros fuera de la página actual', async ({
  page,
}) => {
  await mockPurchases(page);
  const newSupplier = 'bbbbbbbb-1111-4111-8111-111111111111';
  const newItem = 'cccccccc-1111-4111-8111-111111111111';
  const captures: Record<string, unknown>[] = [];
  await page.route('**/api/warehouse/suppliers', (route) =>
    route.fulfill({
      json: {
        code: 'CREATED_SUPPLIER',
        supplier: {
          id: newSupplier,
          version: 0,
          tradeName: 'Proveedor nuevo',
          legalName: 'Empresa nueva',
          isActive: true,
        },
      },
    }),
  );
  await page.route('**/api/warehouse/materials', (route) => {
    captures.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({
      json: {
        code: 'CREATED_MATERIAL',
        material: {
          ...purchaseItem,
          version: 0,
          supplier: { id: newSupplier, tradeName: 'Proveedor nuevo' },
          material: { ...purchaseItem.material, id: newItem, name: 'Material nuevo', version: 0 },
        },
      },
    });
  });
  await page.goto('/compras/materiales');
  await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar compra de materiales', exact: true });
  await expect(
    dialog.getByRole('button', { name: 'Registrar proveedor', exact: true }),
  ).toHaveCount(0);
  await dialog.getByRole('combobox', { name: 'Proveedor', exact: true }).fill('Proveedor nuevo');
  await page
    .getByRole('button', { name: 'Registrar proveedor «Proveedor nuevo»', exact: true })
    .click();
  const supplier = page.getByRole('dialog', { name: 'Registrar proveedor', exact: true });
  await supplier.getByLabel('Razón social', { exact: true }).fill('Empresa nueva');
  await supplier.getByLabel('Nombre comercial', { exact: true }).fill('Proveedor nuevo');
  await supplier.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(supplier).toBeHidden();
  await expect(dialog.getByRole('combobox', { name: 'Proveedor', exact: true })).toHaveValue(
    'Proveedor nuevo',
  );
  await expect(dialog.getByRole('button', { name: 'Registrar material', exact: true })).toHaveCount(
    0,
  );
  const articlePicker = dialog.getByRole('combobox', { name: 'Material', exact: true });
  await articlePicker.fill('Material nuevo');
  await articlePicker.press('Enter');
  const item = page.getByRole('dialog', { name: 'Registrar material', exact: true });
  await item.getByLabel('Nombre', { exact: true }).fill('Material nuevo');
  await item.getByRole('combobox', { name: 'Presentación', exact: true }).click();
  await page.getByRole('option', { name: 'ROLLO', exact: true }).click();
  await item.getByRole('combobox', { name: 'Unidad de medida', exact: true }).click();
  await page.getByRole('option', { name: /Metros cuadrados/ }).click();
  await item.getByLabel('Base', { exact: true }).fill('2');
  await item.getByLabel('Altura', { exact: true }).fill('50');
  await expect(item.getByLabel('Stock inicial', { exact: true })).toHaveCount(0);
  await item.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(item).toBeHidden();
  await expect(dialog.getByRole('combobox', { name: 'Material', exact: true })).toHaveValue(
    'Material nuevo · 2 × 50 · ROLLO',
  );
  expect(captures).toHaveLength(1);
  expect(captures[0]).toMatchObject({ supplierId: newSupplier, creationContext: 'goodsReceipt' });
  expect(captures[0]).not.toHaveProperty('newStock');
  await page.setViewportSize({ width: 1280, height: 900 });
  await dialog
    .getByLabel('Observaciones', { exact: true })
    .fill('Compra con alta rápida de proveedor y material');
  await dialog
    .getByRole('heading', { name: 'Datos de la compra', exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('purchases-desktop.png'), fullPage: true });
});

test('compras: acceso, menú Vue y diálogo móvil sin desbordamiento global', async ({ page }) => {
  const { reads } = await mockPurchases(page, [
    'goods:receipts-page-view',
    'goods:receipts-manage',
  ]);
  await page.goto('/compras');
  await expect(page).toHaveURL(/\/compras\/materiales$/);
  await expect(page.getByRole('cell', { name: 'COM-001', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar Excel', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(menu.getByRole('link', { name: 'Consumibles', exact: true })).toHaveAttribute(
    'href',
    '/compras/consumibles',
  );
  await menu.getByRole('link', { name: 'Consumibles', exact: true }).click();
  await expect(page).toHaveURL(/\/compras\/consumibles$/);
  await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar compra de consumibles', exact: true });
  await expect(dialog.getByRole('combobox', { name: 'Proveedor', exact: true })).toBeDisabled();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  expect(reads.length).toBeGreaterThan(0);
  await page.screenshot({ path: test.info().outputPath('purchases-mobile.png'), fullPage: true });
  await mockPurchases(page, ['materials:read']);
  await page.goto('/compras/materiales');
  await expect(
    page.getByRole('heading', { name: 'Acceso no permitido', exact: true }),
  ).toBeVisible();
});

for (const [path, label] of [
  ['materiales', 'Material'],
  ['consumibles', 'Consumible'],
]) {
  test(
    `compras ${path}: costo total reparte el importe por cantidad y agrega IVA`,
    { tag: path === 'consumibles' ? '@essential' : [] },
    async ({ page }) => {
      const { writes } = await mockPurchases(page);
      const automatic = path === 'consumibles';
      if (automatic)
        await page.route(/\/api\/warehouse\/consumables\?/, (route) =>
          route.fulfill({
            json: pageOf([
              {
                ...purchaseItem,
                material: {
                  ...purchaseItem.material,
                  type: 'CONSUMABLE',
                  base: 1,
                  height: 1,
                  presentation: { ...purchaseItem.material.presentation, name: 'KILOGRAMOS' },
                },
              },
            ]),
          }),
        );
      await page.goto(`/compras/${path}`);
      await page.getByRole('button', { name: 'Nueva compra', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: `Registrar compra de ${path}`, exact: true });
      await dialog.getByRole('combobox', { name: 'Proveedor', exact: true }).click();
      await page.getByRole('option', { name: 'Proveedor Central', exact: true }).click();
      await dialog.getByRole('combobox', { name: 'Persona que recibe', exact: true }).click();
      await page.getByRole('option', { name: personData.fullName, exact: true }).click();
      await dialog.getByRole('radio', { name: 'Remisión', exact: true }).check();
      await dialog.getByRole('combobox', { name: label, exact: true }).click();
      await page
        .getByRole('option', {
          name: automatic ? 'Lona · 1 × 1 · KILOGRAMOS' : 'Lona · 2 × 50 · ROLLO',
          exact: true,
        })
        .click();
      await dialog.getByLabel('Cantidad', { exact: true }).fill('0.75');
      const totalOption = dialog.getByRole('checkbox', {
        name: 'Usar el costo por presentación como costo total',
        exact: true,
      });
      if (automatic) {
        await expect(totalOption).toBeChecked();
        await expect(totalOption).toBeDisabled();
      } else await totalOption.check();
      await dialog.getByLabel('Costo por presentación', { exact: true }).fill('150');
      await dialog.getByRole('button', { name: 'Agregar', exact: true }).click();
      const row = dialog.locator('tbody tr').first();
      await expect(row).toContainText('Total del detalle');
      await expect(row.getByRole('cell', { name: '$150.00', exact: true })).toHaveCount(2);
      await expect(dialog.getByLabel('Totales de compra')).toContainText('$174');
      await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect(dialog).toBeHidden();
      expect(writes[0]!.data).toMatchObject({
        details: [{ quantity: 0.75, costPerUnitType: 150, costIsTotal: true }],
      });
    },
  );
}
