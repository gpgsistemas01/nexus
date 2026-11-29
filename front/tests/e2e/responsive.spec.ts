import { expect, test } from '@playwright/test';
import { PERMISSIONS } from '@nexus/permissions';
import { mockWarehouse } from './warehouseFixtures.js';
import { mockRecords } from './recordsFixtures.js';
import { mockPurchases } from './purchaseFixtures.js';
import { mockIssues, openIssueMode } from './issueFixtures.js';
import { mockMovements } from './movementFixtures.js';
import { mockCatalogs } from './catalogFixtures.js';

const permissions = Object.values(PERMISSIONS);
const views = [
  ['/almacen/articulos', 'Nuevo artículo', mockCatalogs],
  ['/almacen/materiales', 'Nueva existencia', mockWarehouse],
  ['/almacen/consumibles', 'Nueva existencia', mockWarehouse],
  ['/almacen/mermas', 'Nueva merma', mockWarehouse],
  ['/compras/materiales', 'Nueva compra', mockPurchases],
  ['/compras/consumibles', 'Nueva compra', mockPurchases],
  ['/salidas/materiales', 'Nueva salida', mockIssues],
  ['/salidas/consumibles', 'Nueva salida', mockIssues],
  ['/salidas/mermas', 'Nueva salida', mockIssues],
  ['/identidad/personas', 'Nueva persona', mockRecords],
  ['/identidad/usuarios', 'Nuevo usuario', mockRecords],
  ['/directorio/clientes', 'Nuevo cliente', mockRecords],
  ['/directorio/proveedores', 'Nuevo proveedor', mockRecords],
  ['/movimientos/materiales', '', mockMovements],
  ['/movimientos/consumibles', '', mockMovements],
  ['/movimientos/mermas', '', mockMovements],
  ['/catalogos/roles', '', mockCatalogs],
  ['/catalogos/unit-measures', '', mockCatalogs],
] as const;

for (const width of [320, 390, 599, 600, 768, 880, 900, 1024, 1440, 1920]) {
  test(`pantallas y formularios accesibles a ${width} px`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 844 });
    for (const [route, action, prepare] of views) {
      await page.unrouteAll();
      await prepare(page, permissions);
      await page.goto(route);
      await expect(page.locator('main h1'), route).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('.v-data-table__progress .v-progress-linear')).toHaveCount(0);
      const cards = page.locator('.responsive-table-cards').first();
      const tableWrapper = page.locator('.table-frame--fit-columns .v-table__wrapper').first();
      if (width < 600) {
        await expect(cards).toBeVisible();
        await expect(tableWrapper).toBeHidden();
      } else {
        await expect(page.getByRole('table').first()).toBeVisible();
        await expect(cards).toBeHidden();
        await expect(tableWrapper).toBeVisible();
        await expect(tableWrapper).toHaveCSS('overflow-x', 'auto');
        const needsScroll = await tableWrapper.evaluate(
          (wrapper) => wrapper.scrollWidth - wrapper.clientWidth > 1,
        );
        const right = page.getByRole('button', { name: 'Desplazar tabla a la derecha' });
        if (needsScroll) await expect(right).toBeEnabled();
        else await expect(right).toHaveCount(0);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        route,
      ).toBeLessThanOrEqual(width);
      if (action) {
        await page.getByRole('button', { name: action, exact: true }).click();
        const dialog = page.getByRole('dialog').last();
        await expect(dialog).toBeVisible();
        const close = dialog.getByRole('button', { name: 'Cerrar formulario', exact: true });
        await expect(close).toBeInViewport();
        const box = await dialog.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        await close.click();
      }
    }
  });
}

test('inventario en tableta desplaza la tabla dentro de su contenedor', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 844 });
  await mockWarehouse(page, permissions);
  await page.goto('/almacen/materiales');

  const wrapper = page.locator('.table-frame--fit-columns .v-table__wrapper').first();
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.locator('.responsive-table-cards')).toBeHidden();
  await expect(wrapper).toHaveCSS('overflow-x', 'auto');
  const dimensions = await wrapper.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    firstHeaderPosition: getComputedStyle(element.querySelector('thead th')!).position,
    firstCellPosition: getComputedStyle(element.querySelector('tbody td')!).position,
  }));
  expect(dimensions.scrollWidth).toBeGreaterThan(dimensions.clientWidth);
  expect(dimensions.firstHeaderPosition).toBe('sticky');
  expect(dimensions.firstCellPosition).toBe('sticky');
  await page.getByRole('button', { name: 'Desplazar tabla a la derecha' }).first().click();
  await expect.poll(() => wrapper.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
});

test('inventario con ancho suficiente muestra todas las columnas y oculta las flechas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 844 });
  await mockWarehouse(page, permissions);
  await page.goto('/almacen/materiales');

  const table = page.getByRole('table');
  await expect(table).toBeVisible();
  await expect(table.getByRole('row').filter({ hasText: 'Lona' }).first()).toBeVisible();
  for (const column of [
    'Base',
    'Altura',
    'Stock actual',
    'Stock mínimo',
    'Presentación',
    'Cantidad',
    'Unidad',
    'Costo máximo unitario',
    'Activo',
  ]) {
    await expect(table.locator('thead')).toContainText(column);
  }
  await expect(
    table.getByRole('button', { name: 'Editar existencia', exact: true }).first(),
  ).toBeVisible();
  const wrapper = page.locator('.table-frame--fit-columns .v-table__wrapper').first();
  expect(await wrapper.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
    await wrapper.evaluate((element) => element.clientWidth),
  );
  await expect(page.getByRole('button', { name: 'Desplazar tabla a la derecha' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1920);
});

test('mantiene la agrupación y el estilo de subcolumnas en tabla y fichas', async ({ page }) => {
  await mockWarehouse(page, permissions);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/almacen/materiales');

  const cards = page.locator('.responsive-table-card').first();
  const groupedFields = cards.locator('.responsive-table-card__field--subcolumn');
  await expect(cards).toBeVisible();
  await expect(groupedFields.filter({ hasText: 'Medidas' })).toHaveCount(2);
  await expect(groupedFields.first()).toHaveCSS('background-color', 'rgb(255, 243, 217)');
  await expect(groupedFields.first().locator('.responsive-table-card__group')).toHaveText(
    'Medidas',
  );

  for (const width of [600, 768, 900, 1024, 1599, 1600, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    const table = page.getByRole('table').first();
    const subcolumn = table.locator('thead tr').nth(1).locator('th').filter({ hasText: 'Base' });
    await expect(table).toBeVisible();
    await expect(subcolumn).toHaveCSS('background-color', 'rgb(255, 243, 217)');
    await expect(subcolumn).toHaveCSS('color', 'rgb(51, 45, 45)');
    await expect(subcolumn).toHaveCSS('border-bottom-color', 'rgb(216, 133, 0)');
  }
});

test('el texto largo se ajusta al ancho de su celda en tabla y ficha móvil', async ({ page }) => {
  const longName = 'MaterialConNombreMuyLargoSinEspaciosParaProbarElAjuste';
  await mockWarehouse(page, permissions, { materialName: longName });
  await page.setViewportSize({ width: 1024, height: 844 });
  await page.goto('/almacen/materiales');

  const table = page.getByRole('table');
  const nameCell = table
    .getByRole('row')
    .filter({ hasText: longName })
    .first()
    .locator('td')
    .first();
  await expect(nameCell).toContainText(longName);
  const tableCell = await nameCell.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    clientHeight: element.clientHeight,
    lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
  }));
  expect(tableCell.scrollWidth).toBeLessThanOrEqual(tableCell.clientWidth);
  expect(tableCell.clientHeight).toBeGreaterThan(tableCell.lineHeight);

  await page.setViewportSize({ width: 390, height: 844 });
  const cardTitle = page.locator('.responsive-table-card__title-value').first();
  await expect(cardTitle).toContainText(longName);
  const cardText = await cardTitle.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    clientHeight: element.clientHeight,
    lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
  }));
  expect(cardText.scrollWidth).toBeLessThanOrEqual(cardText.clientWidth);
  expect(cardText.clientHeight).toBeGreaterThan(cardText.lineHeight);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

for (const width of [600, 768, 900, 1024, 1440]) {
  for (const resource of ['compras', 'salidas']) {
    test(`partidas de ${resource} legibles a ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1100 });
      const name = 'Lona translúcida para impresión y montaje · referencia Il1 O0';
      if (resource === 'compras') {
        const fixture = await mockPurchases(page);
        Object.assign(fixture.document.details[0]!, {
          materialName: name,
          quantity: '123456.5',
          convertedQuantity: '12345650',
          costPerUnitType: '100',
          conversionUnitCost: '1',
          netPurchaseAmount: '12345650',
          grossPurchaseAmount: '14320954',
        });
        await page.goto('/compras/materiales');
        await page.getByRole('button', { name: 'Consultar compra', exact: true }).first().click();
      } else {
        const fixture = await mockIssues(page);
        Object.assign(fixture.docs.materials.details[0]!, {
          materialName: name,
          quantity: '123456.5',
          convertedQuantity: '12345650',
        });
        await page.goto('/salidas/materiales');
        await openIssueMode(page, 'Surtir salida');
      }
      const dialog = page.getByRole('dialog').last();
      const table = dialog.getByRole('table');
      const itemCellName = resource === 'salidas' ? `${name} Proveedor Central` : name;
      const row = table
        .getByRole('row')
        .filter({ has: page.getByRole('cell', { name: itemCellName, exact: true }) });
      await expect(row).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await dialog.screenshot({
        path: test.info().outputPath('partidas.png'),
        animations: 'disabled',
      });
      const dimensions = await row
        .getByRole('cell', { name: itemCellName, exact: true })
        .evaluate((element) => ({
          width: element.getBoundingClientRect().width,
          fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        }));
      expect(dimensions.width).toBeGreaterThanOrEqual(width < 900 ? 180 : 220);
      expect(dimensions.fontSize).toBeGreaterThanOrEqual(14);
      const headerFontSize = await table
        .getByRole('columnheader')
        .first()
        .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
      expect(headerFontSize).toBeGreaterThanOrEqual(14);
      const quantity = row.getByRole('cell', { name: '123,456.5', exact: true }).first();
      const text = await quantity.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return {
          height: range.getBoundingClientRect().height,
          lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
        };
      });
      expect(text.height).toBeLessThanOrEqual(text.lineHeight + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      if (resource === 'salidas') {
        await row.getByRole('checkbox', { name: `Surtir: ${name}`, exact: true }).check();
        const field = row.getByRole('spinbutton', {
          name: `Cantidad a surtir: ${name}`,
          exact: true,
        });
        await field.scrollIntoViewIfNeeded();
        await field.click();
        await field.fill('123456.5');
        await expect(field).toHaveValue('123456.5');
        expect((await field.boundingBox())!.width).toBeGreaterThanOrEqual(100);
        await dialog.screenshot({
          path: test.info().outputPath('partidas-captura.png'),
          animations: 'disabled',
        });
      }
    });
  }
}
