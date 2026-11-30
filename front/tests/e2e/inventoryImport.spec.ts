import { expect, test, type Page } from '@playwright/test';
import { chooseOption, mockWarehouse } from './warehouseFixtures.js';
import { inventoryImportDraft } from '../fixtures/inventoryImport.js';
import { ids, user } from '../fixtures/inventory.js';
import { mockCatalogs } from './catalogFixtures.js';

const selectOperation = async (page: Page, title: string) => {
  const select = page.getByRole('combobox', { name: 'Operación del archivo', exact: true });
  await select.focus();
  await select.press('Enter');
  await page.getByRole('option', { name: title, exact: true }).click();
  await expect(select).toHaveValue(title);
};

test('artículos: elige una operación y confirma una edición sin proveedor ni stock', async ({
  page,
}) => {
  const { reads } = await mockCatalogs(page, ['material-catalogs:manage']);
  const batch = inventoryImportDraft();
  batch.resource = 'articles';
  batch.mode = 'update';
  batch.filename = 'articulos.xlsx';
  batch.preview!.summary = { total: 1, creates: 0, updates: 1, unchanged: 0, errors: 0 };
  batch.preview!.rows = [
    {
      row: 2,
      id: ids.material,
      name: 'Artículo corregido',
      action: 'update',
      before: { name: 'Artículo' },
      after: { name: 'Artículo corregido' },
      details: {},
      errors: [],
      warnings: [],
    },
  ];
  await page.route('**/api/warehouse/inventory-imports/articles/preview?mode=update', (route) =>
    route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } }),
  );
  await page.route(`**/api/warehouse/inventory-imports/${batch.id}/confirm`, (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ expectedVersion: batch.version });
    return route.fulfill({
      json: {
        code: 'INVENTORY_IMPORT_COMPLETED',
        batch: { ...batch, status: 'COMPLETED', preview: null, result: batch.preview },
      },
    });
  });
  await page.goto('/almacen/articulos');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de artículos', exact: true });
  await selectOperation(page, 'Editar datos');
  await expect(dialog.getByText(/Conserva las columnas grises de ID y versión/)).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Filtrar artículos por nombre' })).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: /Proveedor/ })).toHaveCount(0);
  const operation = dialog.getByRole('combobox', { name: 'Operación del archivo' });
  await operation.press('Enter');
  await expect(page.getByRole('option', { name: 'Ajustar existencias' })).toHaveCount(0);
  await operation.press('Escape');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'articulos.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('fixture: artículos'),
  });
  await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
  await expect(dialog.getByText('Fila 2: Artículo corregido', { exact: true })).toBeVisible();
  const before = reads.length;
  await dialog.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
  await expect(
    dialog.getByText('Importación confirmada. El catálogo de artículos se actualizó.'),
  ).toBeVisible();
  await expect.poll(() => reads.length).toBeGreaterThan(before);
});

test('un archivo de otra operación muestra el rechazo y permite elegir otra plantilla sin confirmar', async ({
  page,
}) => {
  await mockWarehouse(page);
  let confirmations = 0;
  await page.route('**/api/warehouse/inventory-imports/**', (route) => {
    if (route.request().url().includes('/preview'))
      return route.fulfill({
        status: 400,
        json: { code: 'INVENTORY_IMPORT_FILE' },
      });
    confirmations++;
    return route.fulfill({ status: 500, json: { code: 'UNEXPECTED_TEST_WRITE' } });
  });
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'otra-operacion.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('fixture: operación cruzada'),
  });
  await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
  await expect(
    dialog.getByText(/Utiliza una plantilla XLSX válida del módulo y operación seleccionados/),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Confirmar importación', exact: true }),
  ).toHaveCount(0);
  await selectOperation(page, 'Editar datos');
  await expect(dialog.getByRole('button', { name: 'Validar archivo', exact: true })).toBeDisabled();
  expect(confirmations).toBe(0);
});

test('una plantilla de conteo vencida pide descargar otra y permite validar el reemplazo', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockWarehouse(page);
  const batch = inventoryImportDraft();
  batch.mode = 'adjust';
  let uploads = 0;
  await page.route('**/api/warehouse/inventory-imports/materials/preview?mode=adjust', (route) => {
    uploads++;
    return uploads === 1
      ? route.fulfill({ status: 400, json: { code: 'INVENTORY_IMPORT_TEMPLATE_EXPIRED' } })
      : route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } });
  });
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await selectOperation(page, 'Ajustar existencias');
  const file = dialog.locator('input[type=file]');
  const validate = dialog.getByRole('button', { name: 'Validar archivo', exact: true });
  const confirm = dialog.getByRole('button', { name: 'Confirmar importación', exact: true });
  const upload = (name: string) =>
    file.setInputFiles({
      name,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(name),
    });
  await upload('conteo-vencido.xlsx');
  await dialog
    .getByText('El servidor descarta el archivo', { exact: false })
    .scrollIntoViewIfNeeded();
  await expect(
    dialog.getByRole('combobox', { name: 'Operación del archivo', exact: true }),
  ).not.toBeInViewport();
  await validate.click();
  const alert = dialog.getByRole('alert').filter({ hasText: 'Descarga una nueva' });
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(validate).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByText('conteo-vencido.xlsx', { exact: false })).toBeVisible();
  await expect(confirm).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Descargar plantilla' })).toBeEnabled();
  await upload('conteo-actual.xlsx');
  await expect(alert).toHaveCount(0);
  await validate.click();
  await expect(confirm).toBeEnabled();
});

test('un operador de conteo sólo dispone de Ajustar existencias y conserva las referencias necesarias', async ({
  page,
}) => {
  await mockWarehouse(
    page,
    user.permissions.filter(
      (permission) => !['inventory:costs-read', 'materials:write'].includes(permission),
    ),
  );
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const select = page.getByRole('combobox', { name: 'Operación del archivo', exact: true });
  await expect(select).toHaveValue('Ajustar existencias');
  await select.focus();
  await select.press('Enter');
  await expect(
    page.getByRole('option', { name: 'Ajustar existencias', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('option', { name: 'Alta', exact: true })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'Editar datos', exact: true })).toHaveCount(0);
});

test('el selector asigna una operación a todo el Excel y cambiarla retira el archivo anterior', async ({
  page,
}) => {
  await mockWarehouse(page);
  const batch = inventoryImportDraft();
  const referenceNumber = 'AJU-2026-000123';
  batch.mode = 'adjust';
  batch.preview!.summary = { total: 1, creates: 0, updates: 1, unchanged: 0, errors: 0 };
  batch.preview!.rows = [
    {
      row: 2,
      id: ids.material,
      name: 'Artículo contado',
      action: 'update',
      before: { currentStock: 2, convertedQuantity: 26.129999 },
      after: { currentStock: 0, convertedQuantity: 0 },
      details: { difference: -2, reason: 'Conteo físico', observations: 'Conteo comprobado' },
      errors: [],
      warnings: [],
    },
  ];
  let uploads = 0;
  const writes: unknown[] = [];
  await page.route('**/api/warehouse/inventory-imports/**', (route) => {
    if (route.request().url().includes('/preview?mode=adjust')) {
      uploads++;
      return route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } });
    }
    writes.push(route.request().postDataJSON());
    const result = {
      ...batch.preview!,
      adjustment: { id: '62114610-cc07-4a54-b317-af0517bcf913', referenceNumber },
      rows: batch.preview!.rows.map((row) => ({
        ...row,
        details: { ...row.details, adjustmentReference: referenceNumber },
      })),
    };
    return route.fulfill({
      json: {
        code: 'INVENTORY_IMPORT_COMPLETED',
        batch: { ...batch, status: 'COMPLETED', preview: null, result },
      },
    });
  });
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await expect(
    dialog.getByRole('combobox', { name: 'Operación del archivo', exact: true }),
  ).toHaveValue('Alta');
  const file = {
    name: 'inventario.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('fixture: conteo'),
  };
  await dialog.locator('input[type=file]').setInputFiles(file);
  await selectOperation(page, 'Ajustar existencias');
  expect(
    await dialog
      .locator('input[type=file]')
      .evaluate((input: HTMLInputElement) => input.files?.length),
  ).toBe(0);
  await expect(dialog.getByRole('button', { name: 'Validar archivo', exact: true })).toBeDisabled();
  await dialog.locator('input[type=file]').setInputFiles(file);
  await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
  await expect(dialog.getByText('Artículo contado', { exact: false })).toBeVisible();
  await expect(dialog.getByText('se omiten del ajuste.', { exact: false })).toHaveCount(0);
  await expect(dialog.getByText('Motivo del ajuste', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Conteo comprobado', { exact: true })).toHaveCount(1);
  await expect(dialog.getByText('26.13 → 0.00', { exact: true })).toBeVisible();
  await expect(
    dialog.getByRole('combobox', { name: 'Operación del archivo', exact: true }),
  ).toHaveCount(0);
  await expect(dialog.getByText('Ajustar existencias', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
  await expect(dialog.getByText(referenceNumber, { exact: true })).toHaveCount(1);
  await expect(dialog.getByText('Ajuste aplicado. Folio', { exact: false })).toBeVisible();
  await expect(dialog.getByText('26.13 → 0.00', { exact: true })).toBeVisible();
  expect(uploads).toBe(1);
  expect(writes).toHaveLength(1);
});

test('el conteo confirmado sin cambios muestra el recibo sin folio de ajuste', async ({ page }) => {
  await mockWarehouse(page);
  const batch = inventoryImportDraft();
  batch.mode = 'adjust';
  batch.preview = {
    summary: { total: 2, creates: 0, updates: 0, unchanged: 1, skipped: 1, errors: 0 },
    rows: [
      {
        row: 2,
        id: ids.material,
        name: 'Existencia sin cambios',
        action: 'unchanged',
        before: { currentStock: 2 },
        after: { currentStock: 2 },
        details: { difference: 0 },
        errors: [],
        warnings: [],
      },
      {
        row: 3,
        id: null,
        name: 'Existencia sin capturar',
        action: 'skipped',
        before: null,
        after: null,
        details: {},
        errors: [],
        warnings: [],
      },
    ],
  };
  await page.route('**/api/warehouse/inventory-imports/materials/preview?mode=adjust', (route) =>
    route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } }),
  );
  await page.route(`**/api/warehouse/inventory-imports/${batch.id}/confirm`, (route) =>
    route.fulfill({
      json: {
        code: 'INVENTORY_IMPORT_COMPLETED',
        batch: { ...batch, status: 'COMPLETED', preview: null, result: batch.preview },
      },
    }),
  );
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await selectOperation(page, 'Ajustar existencias');
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'conteo.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('fixture: conteo sin cambios'),
  });
  await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
  const skippedRow = dialog.getByRole('listitem').filter({ hasText: 'Existencia sin capturar' });
  const skippedNotice = dialog.getByRole('status').filter({ hasText: 'se omiten del ajuste.' });
  await expect(skippedNotice).toBeVisible();
  await expect(skippedNotice).toContainText(
    'Puedes confirmar la importación dejando esas filas en blanco.',
  );
  await expect(skippedNotice).toContainText('Si quieres incluirlas');
  await expect(skippedRow).toContainText('Sin conteo');
  const confirm = dialog.getByRole('button', { name: 'Confirmar importación', exact: true });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(
    dialog.getByText('Importación confirmada sin cambios de existencias.'),
  ).toBeVisible();
  await expect(skippedNotice).toBeVisible();
  await expect(skippedNotice).not.toContainText('descarta el borrador');
  await expect(skippedRow).toContainText('Sin conteo');
  await expect(dialog.getByText('Ajuste aplicado. Folio', { exact: false })).toHaveCount(0);
});

test('plantillas: actualización de consumibles y altas de merma con proveedor', async ({
  page,
}) => {
  await mockWarehouse(page);
  await page.route('**/api/warehouse/inventory-imports/**/template?**', (route) =>
    route.fulfill({
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body: Buffer.from('fixture: descarga simulada'),
    }),
  );
  for (const [path, resource, update] of [
    ['consumibles', 'consumables', true],
    ['mermas', 'wastes', false],
  ] as const) {
    await page.goto(`/almacen/${path}`);
    await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
    await chooseOption(page, 'Limitar proveedores disponibles', 'Proveedor Central');
    if (update) {
      await selectOperation(page, 'Editar datos');
      await expect(page.getByRole('spinbutton')).toHaveCount(0);
      await expect(
        page.getByText(/Proveedor y Nombre determinan qué registros entran en la plantilla/),
      ).toBeVisible();
      await expect(
        page.getByText(/La plantilla incluirá sólo los registros asociados a este proveedor/),
      ).toBeVisible();
      await expect(
        page.getByText(/Incluye sólo registros cuyo nombre contenga este texto/),
      ).toBeVisible();
      await page
        .getByRole('textbox', { name: 'Filtrar consumibles por nombre', exact: true })
        .fill('Lona');
    } else {
      await expect(
        page.getByText(/Obligatorio para Alta de merma; determina qué materiales aparecen/),
      ).toBeVisible();
      await page
        .getByRole('textbox', { name: 'Buscar material de referencia por nombre', exact: true })
        .fill('Manta');
      await expect(
        page.getByText(/Reduce las opciones de Material de referencia en Catalogos/),
      ).toBeVisible();
    }
    await expect(
      page.getByText(/La hoja Catalogos contiene opciones para las listas desplegables/),
    ).toBeVisible();
    await expect(
      page.getByText(/Las columnas grises son referencias que debes conservar sin editar/),
    ).toBeVisible();
    const requested = page.waitForRequest((request) =>
      request.url().includes(`/inventory-imports/${resource}/template`),
    );
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Descargar plantilla', exact: true }).click(),
    ]);
    const params = new URL((await requested).url()).searchParams;
    expect(params.get('mode')).toBe(update ? 'update' : 'create');
    expect(download.suggestedFilename()).toContain(
      `plantilla_${resource}_${update ? 'update' : 'create'}_`,
    );
    expect(params.get('supplierId')).toBe(ids.supplier);
    expect(params.has('page')).toBe(false);
    if (update) expect(params.get('search')).toBe('Lona');
    else expect(params.get('search')).toBe('Manta');
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  }
});

test('en Alta de materiales, Proveedor limita el catálogo y no las filas nuevas', async ({
  page,
}) => {
  await mockWarehouse(page);
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await expect(
    dialog.getByText(/En Alta de Materiales\/Consumibles, Proveedor sólo limita las opciones/),
  ).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: /por nombre/, exact: true })).toHaveCount(0);
});

test(
  'importación: revisa el stock y confirma en escritorio y móvil',
  { tag: '@essential' },
  async ({ page }) => {
    await mockWarehouse(page);
    const batch = inventoryImportDraft();
    const writes: Record<string, unknown>[] = [];
    await page.route('**/api/warehouse/inventory-imports/**', (route) => {
      if (route.request().url().includes('/preview')) {
        expect(route.request().headers()['content-type']).toContain(
          'multipart/form-data; boundary=',
        );
        return route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } });
      }
      writes.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          code: 'INVENTORY_IMPORT_COMPLETED',
          batch: {
            ...batch,
            version: 1,
            status: 'COMPLETED',
            preview: null,
            result: batch.preview,
          },
        },
      });
    });
    await page.goto('/almacen/materiales');
    await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
    await dialog.locator('input[type=file]').setInputFiles({
      name: 'materiales.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fixture: API simulada'),
    });
    await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await expect(dialog.getByText('Cantidad inicial', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Cantidad convertida', { exact: true })).toBeVisible();
    await expect(dialog.getByText('12.00', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Activo', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Proveedor Central', { exact: true })).toBeVisible();
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(
        dialog.getByRole('button', { name: 'Confirmar importación', exact: true }),
      ).toBeVisible();
      expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await dialog.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
    await expect(
      dialog.getByText('Importación confirmada. El inventario se actualizó.'),
    ).toBeVisible();
    expect(writes).toHaveLength(1);
    expect(writes[0]).toEqual({
      expectedVersion: 0,
      operationId: expect.stringMatching(/^[a-f0-9-]{36}$/),
    });
  },
);

test(
  'recupera la confirmación tras perder la respuesta y recargar sin enviar otra alta',
  { tag: '@essential' },
  async ({ page }) => {
    await mockWarehouse(page);
    const batch = inventoryImportDraft();
    let confirmations = 0;
    await page.route('**/api/warehouse/inventory-imports/**', (route) => {
      if (route.request().url().includes('/preview'))
        return route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } });
      if (route.request().method() === 'POST') {
        confirmations++;
        return route.abort('connectionfailed');
      }
      return route.fulfill({
        json: {
          batch: {
            ...batch,
            status: 'COMPLETED',
            version: 1,
            preview: null,
            result: batch.preview,
          },
        },
      });
    });
    await page.goto('/almacen/materiales');
    await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles({
      name: 'materiales.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fixture: API simulada'),
    });
    await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar importación', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Revisar y reintentar confirmación', exact: true }),
    ).toBeEnabled();
    await expect(page.getByText(/Todavía no se ha guardado ningún cambio/)).toHaveCount(0);
    await expect(page.getByText(/No se ha guardado ninguna fila/)).toHaveCount(0);
    await page.reload();
    await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
    await page
      .getByRole('button', { name: 'Revisar y reintentar confirmación', exact: true })
      .click();
    await expect(
      page.getByText('Importación confirmada. El inventario se actualizó.'),
    ).toBeVisible();
    expect(confirmations).toBe(1);
  },
);

test(
  'los errores bloquean el lote y el permiso de costos controla el acceso al botón',
  { tag: '@essential' },
  async ({ page }) => {
    await mockWarehouse(page);
    const batch = inventoryImportDraft();
    batch.preview!.summary.errors = 1;
    batch.preview!.rows[0]!.action = 'error';
    batch.preview!.rows[0]!.errors = [
      {
        column: 'Cantidad inicial',
        code: 'INVENTORY_PIECE_QUANTITY_REQUIRED',
        message: 'Las cantidades con presentación PIEZA deben ser enteras.',
      },
    ];
    await page.route('**/api/warehouse/inventory-imports/materials/preview?mode=create', (route) =>
      route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } }),
    );
    await page.goto('/almacen/materiales');
    await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles({
      name: 'materiales.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('fixture'),
    });
    await page.getByRole('button', { name: 'Validar archivo', exact: true }).click();
    await expect(
      page.getByText('Cantidad inicial: Las cantidades con presentación PIEZA deben ser enteras.'),
    ).toBeVisible();
    await expect(
      page.getByRole('alert').filter({ hasText: 'No se ha guardado ninguna fila.' }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Confirmar importación', exact: true }),
    ).toHaveCount(0);
    await mockWarehouse(
      page,
      user.permissions.filter(
        (permission) => !['inventory:costs-read', 'materials:adjust-stock'].includes(permission),
      ),
    );
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Tabla de Existencias de materiales', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Importar Excel', exact: true })).toHaveCount(0);
  },
);

test('un duplicado informa el bloqueo completo y permite descargar los errores', async ({
  page,
}) => {
  await mockWarehouse(page);
  const batch = inventoryImportDraft();
  const original = batch.preview!.rows[0]!;
  batch.preview!.summary = { total: 2, creates: 1, updates: 0, unchanged: 0, errors: 1 };
  batch.preview!.rows.push({
    ...original,
    row: 3,
    action: 'error',
    errors: [
      {
        column: 'Material',
        code: 'INVENTORY_IMPORT_VALIDATION',
        message: 'El registro está repetido: coincide con la fila 2 del archivo.',
      },
    ],
  });
  let confirmations = 0;
  await page.route('**/api/warehouse/inventory-imports/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/preview'))
      return route.fulfill({ json: { code: 'INVENTORY_IMPORT_PREVIEW', batch } });
    if (path.endsWith('/errors/excel'))
      return route.fulfill({
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from('fixture: informe de errores'),
      });
    confirmations++;
    return route.fulfill({ status: 500, json: { code: 'UNEXPECTED_TEST_WRITE' } });
  });
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Importar Excel', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Importar Excel de materiales', exact: true });
  await expect(
    dialog.getByText('Aplica una sola operación por archivo.', { exact: false }),
  ).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'materiales.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('fixture: API simulada'),
  });
  await dialog.getByRole('button', { name: 'Validar archivo', exact: true }).click();
  await expect(
    dialog.getByRole('alert').filter({ hasText: 'No se ha guardado ninguna fila.' }),
  ).toBeVisible();
  await expect(
    dialog.getByText('Material: El registro está repetido: coincide con la fila 2 del archivo.'),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Confirmar importación', exact: true }),
  ).toHaveCount(0);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Descargar errores', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^errores_importacion_.*\.xlsx$/);
  expect(confirmations).toBe(0);
});
