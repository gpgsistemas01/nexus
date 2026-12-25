import { expect, test } from '@playwright/test';
import { catalogs, entryId, mockCatalogs } from './catalogFixtures.js';
import { chooseOption } from './warehouseFixtures.js';
import { acknowledgeFormError } from '../helpers/formFeedback.js';

test('artículos: imprime un libro de códigos por familias con un SKU por consumible', async ({
  page,
}) => {
  const { store } = await mockCatalogs(page, ['material-catalogs:manage']);
  await page.addInitScript(() => {
    window.print = () => {
      const printed = document.querySelectorAll('.nexus-barcode-book code');
      const { dataset } = document.documentElement;
      dataset.printCalls = String(Number(dataset.printCalls ?? 0) + 1);
      dataset.printedSkus = Array.from(printed, (label) => label.textContent).join(' ');
    };
  });
  const materialNames = [
    ...Array.from({ length: 55 }, (_, index) => `Lona Front ${index + 1}`),
    'Lona Backlite',
    'Vinil estático',
    'Vinil mate',
    'Vinil de corte mate',
    'Blanco vinil de corte',
    'Vinil rojo',
    'Rojo 032',
    'Vinil de corte brillante',
    'Lona mesh',
    'Foamboard negro de 5 mm',
    'Blanco foam board de 3 mm',
    'PVC espumado gris',
    'Acrílico cristal',
    'Coroplast corrugado',
    'Estireno blanco',
  ];
  const consumableNames = [
    'Azul marino 032',
    'CINTA DOBLE 3M CARA GRIS 1/2"',
    'Cinta de empaque',
    'Papel kraft',
    'BROCA PARA CONCRETO 5/16"',
    'BROCA PARA METAL 3/8"',
    'CABLE PARA BOCINA 20',
    'PINTURA VINILICA',
    'TUBO CONDUIT PVC 1/2"',
  ];
  const labels = [...materialNames, ...consumableNames].map((name, index) => {
    const isConsumable = index >= materialNames.length;
    const generatedSku = `NX-${isConsumable ? 'ART' : 'INV'}-${String(index + 1).padStart(6, '0')}`;
    return {
      id: `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,
      generatedSku,
      sku: generatedSku,
      name,
      type: isConsumable ? 'CONSUMABLE' : 'MATERIAL',
      supplier: isConsumable ? null : 'Mextran',
      presentation: 'ROLLO',
      unitSymbol: 'm²',
      base: '3.2',
      height: '50',
    };
  });
  const material = labels[0]!;
  const consumable = labels[materialNames.length]!;
  const articleFixture = store.get('materials')![0]!;
  store.set('materials', [
    { ...articleFixture, name: material.name },
    { ...articleFixture, id: consumable.id, name: consumable.name, type: consumable.type },
  ]);
  await page.route('**/api/admin/catalogs/materials/barcode-directory/*', (route) => {
    expect(route.request().method()).toBe('PATCH');
    const body = route.request().postDataJSON();
    const isArticle = body.expectedSku === consumable.generatedSku;
    expect(body).toEqual(
      isArticle
        ? { scope: 'articles', expectedSku: consumable.generatedSku, suffix: 'AZUL-MARINO' }
        : { scope: 'offers', expectedSku: material.generatedSku, suffix: 'LONA-MEX' },
    );
    const label = isArticle ? consumable : material;
    label.sku = isArticle ? 'NX-ART-AZUL-MARINO' : 'NX-INV-LONA-MEX';
    return route.fulfill({ json: { sku: label.sku } });
  });
  const supplierFilters: (string | null)[] = [];
  await page.route('**/api/admin/catalogs/materials/barcode-directory?**', (route) => {
    const query = new URL(route.request().url()).searchParams;
    supplierFilters.push(query.get('supplier'));
    const articleId = query.get('articleId');
    if (articleId) {
      const label = articleId === entryId ? material : consumable;
      expect(articleId).toBe(label === material ? entryId : consumable.id);
      expect(query.get('scope')).toBe(label === material ? 'offers' : 'articles');
      expect(query.get('type')).toBe(label.type);
      return route.fulfill({ json: { data: [label] } });
    }

    if (query.get('search') === 'Sin coincidencias') return route.fulfill({ json: { data: [] } });

    const sku = query.get('sku')?.toUpperCase();
    const matching = sku
      ? labels.filter((row) => row.generatedSku.startsWith(sku) || row.sku.startsWith(sku))
      : labels;
    if (query.get('scope') === 'articles') {
      expect(query.get('type')).toBe('CONSUMABLE');
      expect(query.has('supplier')).toBe(false);
      return route.fulfill({ json: { data: matching.filter((row) => row.type === 'CONSUMABLE') } });
    }

    expect(query.get('scope')).toBe('offers');
    return route.fulfill({ json: { data: matching } });
  });
  await page.goto('/catalogos/materials');
  await page.getByRole('button', { name: 'Libro de códigos', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Libro de códigos' });
  const print = dialog.getByRole('button', { name: 'Imprimir o guardar PDF' });
  const advanced = dialog.getByRole('button', { name: /^Opciones avanzadas/ });
  const articleFilter = dialog.getByRole('textbox', { name: 'Artículo', exact: true });
  const supplierFilter = dialog.getByRole('textbox', { name: 'Proveedor' });
  const skuFilter = dialog.getByRole('textbox', { name: 'SKU', exact: true });
  const printState = page.locator('html');
  await expect(print).toBeEnabled();
  await expect(dialog.getByRole('button', { name: 'Generar libro' })).toHaveCount(0);
  await expect(advanced).toHaveAttribute('aria-expanded', 'false');
  await expect(articleFilter).toBeHidden();
  await expect(supplierFilter).toBeHidden();
  await expect(skuFilter).toBeHidden();
  await print.click();
  await expect(printState).toHaveAttribute('data-print-calls', '1');
  await expect(printState).toHaveAttribute('data-printed-skus', /\bNX-INV-000001\b/);
  expect(supplierFilters).toEqual([null]);

  await advanced.click();
  await expect(articleFilter).toBeVisible();
  await supplierFilter.fill('Mextran');
  await skuFilter.fill(material.generatedSku.toLowerCase());
  await expect(dialog.getByRole('button', { name: /Editar SKU|Códigos internos/ })).toHaveCount(0);
  await advanced.click();
  await expect(advanced).toContainText(`SKU «${material.generatedSku.toLowerCase()}»`);
  await print.click();
  await expect(printState).toHaveAttribute('data-print-calls', '2');
  await expect(printState).toHaveAttribute('data-printed-skus', material.generatedSku);
  expect(supplierFilters.at(-1)).toBe('Mextran');

  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.getByRole('button', { name: /Personalizar SKU|Códigos internos/ })).toHaveCount(
    0,
  );
  for (const [label, newSuffix] of [
    [material, 'LONA-MEX'],
    [consumable, 'AZUL-MARINO'],
  ] as const) {
    await page
      .getByRole('row')
      .filter({ has: page.getByRole('cell', { name: label.name, exact: true }) })
      .getByRole('button', { name: 'Editar registro' })
      .click();
    const articleEditor = page.getByRole('dialog', { name: 'Editar artículo', exact: true });
    await articleEditor.getByRole('button', { name: 'Códigos internos', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Códigos internos', exact: true });
    if (label === material) {
      await editor.getByRole('combobox', { name: 'Códigos para', exact: true }).press('ArrowDown');
      await page.getByRole('option', { name: 'Salidas', exact: true }).click();
    }
    await editor.getByRole('button', { name: 'Buscar códigos', exact: true }).click();
    await editor
      .getByRole('combobox', { name: 'SKU interno para editar' })
      .fill(label.generatedSku);
    await page.getByRole('option', { name: new RegExp(label.generatedSku) }).click();
    const suffix = editor.getByRole('textbox', { name: 'Nuevo SKU interno' });
    await suffix.fill(newSuffix);
    await editor.getByRole('button', { name: 'Guardar SKU', exact: true }).click();
    const closeEditor = editor.getByRole('button', { name: 'Cerrar', exact: true });
    await expect(closeEditor).toBeEnabled();
    await closeEditor.click();
    await articleEditor.getByRole('button', { name: 'Cerrar', exact: true }).click();
  }
  await expect(printState).toHaveAttribute('data-print-calls', '2');
  await page.getByRole('button', { name: 'Libro de códigos', exact: true }).click();
  await advanced.click();
  await supplierFilter.fill('Mextran');
  await advanced.click();
  await expect(advanced).toContainText('Proveedor «Mextran»');
  await print.click();
  await expect(printState).toHaveAttribute('data-print-calls', '3');
  expect(supplierFilters.at(-1)).toBe('Mextran');
  await page.emulateMedia({ media: 'print' });
  const book = page.getByRole('region', { name: 'Libro de códigos para imprimir' });
  await expect(book.getByText('NX-INV-LONA-MEX', { exact: true })).toBeVisible();
  await expect(book.getByText('NX-ART-AZUL-MARINO', { exact: true })).toBeVisible();
  await expect(book.getByText('Mextran', { exact: true })).toHaveCount(materialNames.length);
  await expect(book.locator('svg path')).toHaveCount(labels.length);
  for (const family of [
    'Lona Front',
    'Lona Backlite',
    'Vinil',
    'Vinil estático',
    'Vinil mate',
    'Vinil de corte',
    'Lona Mesh',
    'Foamboard',
    'PVC espumado',
    'Acrílico',
    'Coroplast',
    'Estireno',
    'Cinta',
    'Papel',
    'Doble cara',
    'Empaque',
    'Kraft',
    'Brocas',
    'Concreto',
    'Metal',
    'Cable',
    'Bocina',
    'Pintura',
    'Vinílica',
    'Tubos',
    'Conduit PVC',
  ]) {
    await expect(book.getByRole('heading', { name: family, exact: true })).toBeVisible();
  }
  await expect(
    book.getByRole('region', { name: 'Lona Front', exact: true }).getByRole('listitem'),
  ).toHaveCount(55);
  await expect(
    book.getByRole('region', { name: 'Lona Backlite', exact: true }).getByRole('listitem'),
  ).toHaveCount(1);
  await expect(
    book.getByRole('region', { name: 'Foamboard', exact: true }).getByRole('listitem'),
  ).toHaveCount(2);
  const cutVinyl = book.getByRole('region', { name: 'Vinil de corte', exact: true });
  await expect(cutVinyl.getByRole('heading', { name: 'Mate', exact: true })).toBeVisible();
  await expect(cutVinyl.getByRole('heading', { name: 'Brillante', exact: true })).toBeVisible();
  await expect(cutVinyl.getByRole('heading', { name: 'Blanco', exact: true })).toHaveCount(0);
  await expect(cutVinyl.getByText('Blanco vinil de corte', { exact: true })).toBeVisible();
  await expect(
    book
      .getByRole('region', { name: 'Materiales', exact: true })
      .getByText('Rojo 032', { exact: true }),
  ).toBeVisible();
  await expect(
    book
      .getByRole('region', { name: 'Consumibles', exact: true })
      .getByText('Azul marino 032', { exact: true }),
  ).toBeVisible();
  await expect(book.getByRole('heading', { name: 'Otros artículos', exact: true })).toHaveCount(0);
  const label = book
    .getByRole('region', { name: 'Lona Front', exact: true })
    .getByRole('listitem')
    .first();
  await expect(label).toContainText('Material · ROLLO · m²');
  const barcode = await label.locator('svg').evaluate((element) => {
    const svg = element as SVGSVGElement;
    const { x, width: moduleCount } = svg.viewBox.baseVal;
    const { width, height } = svg.getBoundingClientRect();
    const bars = svg.querySelector('path')!.getBBox();
    return {
      width,
      height,
      moduleCount,
      margins: [bars.x - x, x + moduleCount - bars.x - bars.width],
    };
  });
  const pixelsPerMillimeter = 96 / 25.4;
  expect(barcode.width / barcode.moduleCount / pixelsPerMillimeter).toBeCloseTo(0.34, 2);
  expect(barcode.height / pixelsPerMillimeter).toBeCloseTo(14.96, 1);
  expect(barcode.margins).toEqual([10, 10]);
  expect((await label.boundingBox())?.height).toBeLessThan(42 * pixelsPerMillimeter);
  const pdf = await page.pdf({ format: 'A4' });
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThan(1);

  await page.emulateMedia({ media: 'screen' });
  await dialog.getByRole('combobox', { name: 'Códigos para', exact: true }).press('ArrowDown');
  await page.getByRole('option', { name: 'Compras', exact: true }).click();
  await dialog.getByRole('combobox', { name: 'Tipo de artículo', exact: true }).press('ArrowDown');
  await page.getByRole('option', { name: 'Consumibles', exact: true }).click();
  await expect(advanced).not.toContainText('Mextran');
  await print.click();
  await expect(printState).toHaveAttribute('data-print-calls', '4');
  await page.emulateMedia({ media: 'print' });
  await expect(book.getByText('NX-ART-AZUL-MARINO', { exact: true })).toBeVisible();
  await expect(book.getByText('Mextran', { exact: true })).toHaveCount(0);
  await expect(book.locator('svg path')).toHaveCount(consumableNames.length);

  await page.emulateMedia({ media: 'screen' });
  await advanced.click();
  await expect(supplierFilter).toHaveCount(0);
  await articleFilter.fill('Sin coincidencias');
  await advanced.click();
  await expect(advanced).toContainText('Artículo «Sin coincidencias»');
  await print.click();
  await expect(dialog.getByRole('status')).toHaveText(
    'No hay códigos que coincidan con los filtros.',
  );
  await expect(printState).toHaveAttribute('data-print-calls', '4');
  await expect(page.locator('.nexus-barcode-book')).toHaveCount(0);
});

test('artículos: la unificación manual requiere el permiso específico', async ({ page }) => {
  await mockCatalogs(page, ['material-catalogs:manage']);
  await page.goto('/catalogos/materials');
  await expect(page.getByRole('button', { name: 'Unificar artículos', exact: true })).toHaveCount(
    0,
  );
});

test('artículos: selecciona manualmente, revisa y confirma la unificación', async ({ page }) => {
  const { store } = await mockCatalogs(page, ['material-catalogs:manage', 'materials:merge']);
  const source = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Artículo origen',
    version: 2,
    type: 'MATERIAL',
    presentationId: 'presentation-1',
    unitMeasureId: 'unit-1',
    presentation: { name: 'ROLLO' },
    unitMeasure: { name: 'METRO', symbol: 'm' },
    base: 2,
    height: 3,
    _count: { supplierMaterials: 1 },
  };
  const target = {
    ...source,
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Artículo destino',
    version: 4,
  };
  const differentSize = {
    ...source,
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Artículo de otra medida',
    height: 4,
  };
  store.set('materials', [source, target, differentSize]);
  await page.route(`**/api/admin/catalogs/materials/${source.id}/merge-suggestions`, (route) =>
    route.fulfill({ json: { data: [{ id: target.id, name: target.name }] } }),
  );
  const revision = 'a'.repeat(64);
  await page.route(`**/api/admin/catalogs/materials/${source.id}/merge-preview?**`, (route) =>
    route.fulfill({
      json: {
        source: { ...source, sku: null },
        target: { ...target, sku: null },
        revision,
        skuToRetain: null,
        offers: {
          moved: 1,
          combined: 1,
          combinations: [
            {
              supplierName: 'Proveedor Central',
              sourceStock: '2',
              targetStock: '5',
              resultingStock: '7',
            },
          ],
        },
        references: {
          goodsReceiptDetails: 1,
          goodsIssueDetails: 0,
          movementDetails: 0,
          stockAdjustmentDetails: 0,
          goodsReceiptDetailChanges: 0,
          goodsIssueReturns: 0,
          wasteRolls: 0,
        },
        affectedReferences: 1,
      },
    }),
  );
  let submitted: Record<string, unknown> | undefined;
  await page.route(`**/api/admin/catalogs/materials/${source.id}/merge`, (route) => {
    submitted = route.request().postDataJSON();
    store.set('materials', [target]);
    return route.fulfill({
      json: {
        code: 'MERGED_MATERIAL',
        movedOffers: 2,
        movedReferences: 1,
        combinedOffers: 1,
      },
    });
  });

  await page.goto('/catalogos/materials');
  await page.getByRole('button', { name: 'Unificar artículos', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Unificar artículos', exact: true });
  const destination = dialog.getByRole('combobox', { name: 'Artículo que se conservará' });
  await expect(destination).toBeDisabled();
  const select = async (label: string, search: string) => {
    const combobox = dialog.getByRole('combobox', { name: label, exact: true });
    await combobox.click();
    await combobox.fill(search);
    await page.getByRole('option', { name: new RegExp(search) }).click();
  };
  await select('Artículo que se retirará', source.name);
  const suggestions = dialog.getByRole('region', { name: 'Artículos sugeridos' });
  const suggestion = suggestions.getByRole('button', { name: /Artículo destino/ });
  await expect(suggestion).toBeVisible();
  await expect(destination).toHaveValue('');
  await expect(dialog.getByRole('button', { name: 'Revisar unificación' })).toBeDisabled();
  const matchingArticles = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      url.pathname.endsWith('/catalogs/materials') &&
      url.searchParams.get('type') === source.type &&
      url.searchParams.get('presentationId') === source.presentationId &&
      url.searchParams.get('unitMeasureId') === source.unitMeasureId
    );
  });
  await destination.click();
  await matchingArticles;
  await expect(page.getByRole('option', { name: /Artículo de otra medida/ })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await destination.press('Escape');
  await suggestion.click();
  await expect(destination).toHaveValue(target.name);
  expect(submitted).toBeUndefined();
  await dialog.getByRole('button', { name: 'Revisar unificación', exact: true }).click();
  await expect(dialog.getByText('Se retira', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Se conserva', { exact: true })).toBeVisible();
  await expect(dialog.getByText('2 + 5 = 7', { exact: false })).toBeVisible();
  await expect(dialog.getByText(/1 referencias al artículo conservado/)).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Confirmar unificación', exact: true }),
  ).toBeDisabled();
  await dialog
    .getByRole('textbox', { name: 'Motivo de la unificación' })
    .fill('Unificación manual');
  await dialog.getByRole('button', { name: 'Confirmar unificación', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('cell', { name: target.name, exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: source.name, exact: true })).toHaveCount(0);
  expect(submitted).toEqual({
    targetId: target.id,
    expectedRevision: revision,
    reason: 'Unificación manual',
  });
});

test('catálogos: los nombres recibidos se muestran como texto sin crear HTML', async ({ page }) => {
  const { store } = await mockCatalogs(page);
  const name = '<img data-injected src=x onerror="window.__nexusInjected=true">';
  store.set('roles', [{ id: entryId, name, isActive: true, version: 7 }]);
  await page.goto('/catalogos/roles');
  await expect(page.getByRole('cell', { name, exact: true })).toBeVisible();
  await expect(page.locator('[data-injected]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue(name);
  await expect(page.locator('[data-injected]')).toHaveCount(0);
  expect(await page.evaluate(() => Reflect.get(window, '__nexusInjected'))).toBeUndefined();
});

test('catálogos: navegación Vue, seis rutas y cuenta con acceso exclusivo a catálogos', async ({
  page,
}) => {
  await mockCatalogs(page, ['catalogs:manage']);
  await page.goto('/almacen');
  await expect(page).toHaveURL(/\/catalogos\/departments$/);
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  const menu = page.getByRole('navigation', { name: 'Navegación principal' });
  await expect(menu.getByRole('button', { name: 'Almacén', exact: true })).toBeHidden();
  await expect(menu.getByRole('button', { name: 'Catálogos', exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  for (const catalog of catalogs) {
    await expect(menu.getByRole('link', { name: catalog.label, exact: true })).toHaveAttribute(
      'href',
      `/catalogos/${catalog.name}`,
    );
  }
  await menu.getByRole('link', { name: 'Roles', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tabla de Roles', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tabla de Roles', exact: true })).toBeVisible();
  await page.goto('/catalogos/no-existe');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
});

for (const catalog of catalogs) {
  test(`catálogos: alta de ${catalog.label} con validación, campos y estado inactivo`, async ({
    page,
  }) => {
    const { writes } = await mockCatalogs(page);
    await page.goto(`/catalogos/${catalog.name}`);
    await expect(
      page.getByRole('heading', { name: `Tabla de ${catalog.label}`, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Registro existente', exact: true })).toBeVisible();
    await page.getByRole('button', { name: catalog.create, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: `Registrar ${catalog.entity}`, exact: true });
    await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).focus();
    await dialog.getByRole('button', { name: 'Cerrar', exact: true }).focus();
    await expect(dialog.getByText(/valor requerido/)).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(
      dialog.getByText(`El nombre de ${catalog.entity} es un valor requerido`, { exact: true }),
    ).toBeVisible();
    const name = 'Registro nuevo';
    await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).fill(name);
    if (catalog.name === 'unit-measures')
      await dialog.getByRole('textbox', { name: 'Símbolo', exact: true }).fill('u');
    else await expect(dialog.getByRole('textbox', { name: 'Símbolo', exact: true })).toBeHidden();
    await dialog.getByRole('checkbox', { name: 'Activo', exact: true }).uncheck();
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page
        .getByRole('row')
        .filter({ has: page.getByRole('cell', { name, exact: true }) })
        .getByText('No', { exact: true }),
    ).toBeVisible();
    expect(writes.at(-1)).toEqual({
      method: 'POST',
      catalog: catalog.name,
      data: { name, isActive: false, ...(catalog.name === 'unit-measures' ? { symbol: 'u' } : {}) },
    });
    await expect(page.getByRole('button', { name: 'Eliminar', exact: true })).toBeHidden();
  });
}

test('catálogos: edición usa PUT con la versión leída y conserva símbolo y estado', async ({
  page,
}) => {
  const { writes } = await mockCatalogs(page);
  await page.goto('/catalogos/unit-measures');
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar unidad de medida', exact: true });
  await expect(dialog.getByRole('textbox', { name: 'Símbolo', exact: true })).toHaveValue('m');
  await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Metro nuevo');
  await dialog.getByRole('textbox', { name: 'Símbolo', exact: true }).fill('mt');
  await dialog.getByRole('checkbox', { name: 'Activo', exact: true }).uncheck();
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes).toEqual([
    {
      method: 'PUT',
      catalog: 'unit-measures',
      data: { name: 'Metro nuevo', symbol: 'mt', isActive: false, expectedVersion: 7 },
    },
  ]);
  await expect(page.getByRole('cell', { name: 'Metro nuevo', exact: true })).toBeVisible();
});

test('catálogos: conflicto conserva captura, impide reenvío y exige nueva lectura', async ({
  page,
}) => {
  const { store, writes } = await mockCatalogs(page);
  let rejected = 0;
  await page.route('**/api/admin/catalogs/roles/*', async (route) => {
    if (rejected++) return route.fallback();
    expect(route.request().postDataJSON().expectedVersion).toBe(7);
    store.set('roles', [
      { id: entryId, name: 'Nombre actualizado por otra persona', isActive: true, version: 8 },
    ]);
    return route.fulfill({ status: 409, json: { code: 'RECORD_VERSION_CONFLICT' } });
  });
  await page.goto('/catalogos/roles');
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar rol', exact: true });
  await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Mi captura');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await acknowledgeFormError(page, 'El registro cambió');
  await expect(dialog.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue(
    'Mi captura',
  );
  await expect(dialog.getByRole('button', { name: 'Actualizar', exact: true })).toBeDisabled();
  expect(rejected).toBe(1);
  await dialog.getByRole('button', { name: 'Cerrar y actualizar catálogo', exact: true }).click();
  await expect(
    page.getByRole('cell', { name: 'Nombre actualizado por otra persona', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Segunda captura');
  await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes.at(-1)?.data.expectedVersion).toBe(8);
});

test('catálogos: el error de envío bloquea el fondo y requiere aceptar antes de reintentar', async ({
  page,
}) => {
  await mockCatalogs(page);
  let attempts = 0;
  await page.route('**/api/admin/catalogs/roles/*', (route) => {
    attempts++;
    return route.fulfill({ status: 503, json: { code: 'SERVER_ERROR' } });
  });
  await page.goto('/catalogos/roles');
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Editar rol', exact: true });
  await editor.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Captura conservada');
  const error = page.getByRole('alertdialog', {
    name: 'No se pudo completar la operación',
    exact: true,
  });
  for (let attempt = 1; attempt <= 2; attempt++) {
    await editor.getByRole('button', { name: 'Actualizar', exact: true }).click();
    await expect(error).toBeVisible();
    expect(attempts).toBe(attempt);
    await page.keyboard.press('Escape');
    await page.mouse.click(2, 2);
    await expect(error).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(error.getByRole('button', { name: 'Volver al formulario' })).toBeFocused();
    await acknowledgeFormError(page, 'No se pudo completar');
    await expect(editor.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue(
      'Captura conservada',
    );
    expect(attempts).toBe(attempt);
  }
});

test('catálogos: un rechazo de validación se corrige junto al campo sin otro modal', async ({
  page,
}) => {
  const { writes } = await mockCatalogs(page);
  let attempts = 0;
  await page.route('**/api/admin/catalogs/roles/*', (route) => {
    if (attempts++) return route.fallback();
    return route.fulfill({
      status: 400,
      json: { code: 'VALIDATION_ERROR', errors: { name: { code: 'NAME_REQUIRED' } } },
    });
  });
  await page.goto('/catalogos/roles');
  await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Editar rol', exact: true });
  await editor.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Captura');
  await editor.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(
    editor.getByRole('textbox', { name: 'Nombre', exact: true }),
  ).toHaveAccessibleDescription('El nombre es requerido.');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(writes).toHaveLength(0);
  await editor.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Nombre corregido');
  await editor.getByRole('button', { name: 'Actualizar', exact: true }).click();
  await expect(editor).toBeHidden();
  expect(writes).toHaveLength(1);
});

test('catálogos: búsqueda, paginación, recuperación de lectura y vista móvil', async ({ page }) => {
  const { store, reads } = await mockCatalogs(page);
  store.set(
    'roles',
    Array.from({ length: 21 }, (_, index) => ({
      id: `role-${index}`,
      name: `Rol ${String(index + 1).padStart(2, '0')}`,
      isActive: true,
      version: 0,
    })),
  );
  let fail = true;
  await page.route('**/api/admin/catalogs/roles?**', (route) => {
    if (!fail) return route.fallback();
    return route.fulfill({ status: 503, json: { code: 'UNAVAILABLE' } });
  });
  await page.goto('/catalogos/roles');
  await expect(page.getByRole('heading', { name: 'Tabla de Roles', exact: true })).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Rol 01', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Rol 11', exact: true })).toBeVisible();
  expect(reads.at(-1)?.searchParams.get('start')).toBe('10');
  await page.getByRole('textbox', { name: 'Buscar por nombre', exact: true }).fill('Rol 21');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Rol 21', exact: true })).toBeVisible();
  await expect(page.locator('.v-data-table-footer')).toContainText(/1\s*[–-]\s*1 de 1/);
  await expect(page.locator('.server-table__count')).toHaveText('1 registro en esta página');
  await page.setViewportSize({ width: 390, height: 844 });
  const cardHeading = page.locator('.responsive-table-card h3').first();
  await expect(cardHeading).toBeVisible();
  await expect(cardHeading).toHaveCSS('font-weight', '700');
  await expect(cardHeading).toHaveCSS('border-bottom-width', '1px');
  const fieldHeading = page.locator('.responsive-table-card dt').first();
  await expect(fieldHeading).toBeVisible();
  await expect(fieldHeading).toHaveCSS('font-weight', '600');
  await expect(page.locator('.server-table__count')).toHaveText('1 registro en esta página');
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(reads.at(-1)?.searchParams.get('start')).toBe('0');
  expect(reads.at(-1)?.searchParams.get('search')).toBe('Rol 21');
  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Rol 01', exact: true })).toBeVisible();
  await expect(page.locator('.server-table__count')).toHaveText('10 registros en esta página');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.server-table__count')).toHaveText('10 registros en esta página');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole('button', { name: 'Nuevo rol', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar rol', exact: true });
    await expect(dialog.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page.getByRole('button', { name: 'Menú', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Catálogos', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cerrar menú', exact: true })).toHaveCount(0);
    const menuButton = page.getByRole('button', { name: 'Menú', exact: true });
    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.v-navigation-drawer')).not.toHaveClass(
      /v-navigation-drawer--active/,
    );
  }
});

test('catálogos: acceso directo sin permiso no consulta la API administrativa', async ({
  page,
}) => {
  const { reads } = await mockCatalogs(page, ['materials:read']);
  await page.goto('/catalogos/roles');
  await expect(
    page.getByRole('heading', { name: 'Acceso no permitido', exact: true }),
  ).toBeVisible();
  expect(reads).toEqual([]);
  await page.goto('/almacen/materiales');
  await page.getByRole('button', { name: 'Menú', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Catálogos', exact: true })).toBeHidden();
});

for (const status of [401, 403])
  test(`catálogos: revocación ${status} durante la escritura cierra el acceso`, async ({
    page,
  }) => {
    await mockCatalogs(page);
    await page.route('**/api/auth/refresh', (route) =>
      route.fulfill({ status: 401, json: { code: 'INVALID_AUTH' } }),
    );
    await page.goto('/catalogos/roles');
    await page.getByRole('button', { name: 'Nuevo rol', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar rol', exact: true });
    await dialog.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Operador');
    await page.route('**/api/admin/catalogs/roles', (route) =>
      route.fulfill({ status, json: { code: 'INVALID_AUTH' } }),
    );
    await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(
      page.getByRole('heading', {
        name: status === 401 ? 'Iniciar sesión' : 'Acceso no permitido',
        exact: true,
      }),
    ).toBeVisible();
  });

for (const type of ['Material', 'Consumible']) {
  test(
    `catálogos: Material consulta, crea ${type} sin proveedor y edita sólo datos habilitados`,
    { tag: type === 'Material' ? '@essential' : [] },
    async ({ page }) => {
      const { store, writes } = await mockCatalogs(page, [
        'catalogs:manage',
        'material-catalogs:manage',
      ]);
      store.set('presentations', [{ id: entryId, name: 'PIEZA', version: 0, isActive: true }]);
      store.set('unit-measures', [
        { id: entryId, name: 'PIEZA', symbol: 'PZA.', version: 0, isActive: true },
      ]);
      await page.goto('/catalogos/materials');
      await expect(page).toHaveURL(/\/almacen\/articulos$/, { timeout: 15_000 });
      await expect(
        page.getByRole('heading', { name: 'Tabla de Artículos', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Menú', exact: true }).click();
      await expect(
        page
          .getByRole('navigation', { name: 'Navegación principal' })
          .getByRole('button', { name: 'Almacén', exact: true }),
      ).toHaveAttribute('aria-expanded', 'true');
      await expect(
        page
          .getByRole('navigation', { name: 'Navegación principal' })
          .getByRole('link', { name: 'Artículos', exact: true }),
      ).toHaveAttribute('href', '/almacen/articulos');
      await page
        .getByRole('navigation', { name: 'Navegación principal' })
        .getByRole('link', { name: 'Artículos', exact: true })
        .click();
      await expect(
        page.getByRole('cell', { name: 'Material de catálogo', exact: true }),
      ).toBeVisible();
      for (const name of ['Proveedor', 'Existencia', 'Costo', 'Activo'])
        await expect(page.getByRole('columnheader', { name, exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Nuevo artículo', exact: true }).click();
      const create = page.getByRole('dialog', { name: 'Registrar artículo', exact: true });
      const name = `Artículo ${type}`;
      await create.getByLabel('Nombre', { exact: true }).fill(name);
      await create.getByRole('combobox', { name: 'Tipo', exact: true }).press('ArrowDown');
      await page.getByRole('option', { name: type, exact: true }).click();
      await create.getByRole('combobox', { name: 'Presentación', exact: true }).click();
      await page.getByRole('option', { name: 'PIEZA', exact: true }).click();
      await create.getByRole('combobox', { name: 'Unidad de medida', exact: true }).click();
      await page.getByRole('option', { name: 'PIEZA (PZA.)', exact: true }).click();
      await expect(create.getByRole('checkbox', { name: 'Activo', exact: true })).toHaveCount(0);
      await expect(create.getByRole('combobox', { name: 'Proveedor', exact: true })).toHaveCount(0);
      await create.getByRole('button', { name: 'Guardar', exact: true }).click();
      await expect(create).toBeHidden();
      expect(writes[0]?.data).toEqual({
        name,
        type: type === 'Material' ? 'MATERIAL' : 'CONSUMABLE',
        presentationId: entryId,
        unitMeasureId: entryId,
        base: null,
        height: null,
      });
      await expect(page.getByRole('cell', { name, exact: true })).toBeVisible();
      await page
        .getByRole('row')
        .filter({ hasText: 'Material de catálogo' })
        .getByRole('button', { name: 'Editar registro', exact: true })
        .click();
      const edit = page.getByRole('dialog', { name: 'Editar artículo', exact: true });
      await expect(edit.getByRole('combobox', { name: 'Tipo', exact: true })).toBeEnabled();
      for (const label of ['Presentación', 'Unidad de medida'])
        await expect(edit.getByRole('combobox', { name: label, exact: true })).toBeDisabled();
      await expect(edit.getByLabel('Base', { exact: true })).toHaveAttribute('readonly', '');
      await edit.getByLabel('Nombre', { exact: true }).fill('Material editado');
      await expect(edit.getByLabel('Stock mínimo', { exact: true })).toHaveCount(0);
      await edit.getByRole('button', { name: 'Actualizar', exact: true }).click();
      await expect(edit).toBeHidden();
      expect(writes[1]?.data).toEqual({
        name: 'Material editado',
        expectedVersion: 7,
      });
      await expect(page.getByRole('cell', { name: 'Material editado', exact: true })).toBeVisible();
    },
  );
}

test(
  'catálogo de Almacén: edita identidad completa sin proveedor y restringe otros catálogos',
  { tag: '@essential' },
  async ({ page }) => {
    const { store, writes } = await mockCatalogs(page, ['material-catalogs:manage']);
    store.get('materials')![0]!._count = { supplierMaterials: 0 };
    store.set('presentations', [{ id: entryId, name: 'PIEZA', version: 0, isActive: true }]);
    store.set('unit-measures', [
      { id: entryId, name: 'PIEZA', symbol: 'PZA.', version: 0, isActive: true },
    ]);
    await page.goto('/almacen/articulos');
    await page.getByRole('button', { name: 'Editar registro', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Editar artículo', exact: true });
    await dialog.getByRole('combobox', { name: 'Tipo', exact: true }).press('ArrowDown');
    await page.getByRole('option', { name: 'Consumible', exact: true }).click();
    await expect(dialog.getByRole('combobox', { name: 'Presentación', exact: true })).toBeEnabled();
    await expect(
      dialog.getByRole('combobox', { name: 'Unidad de medida', exact: true }),
    ).toBeEnabled();
    await expect(dialog.getByLabel('Base', { exact: true })).toBeEditable();
    await dialog.getByRole('button', { name: 'Actualizar', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(writes[0]?.data).toMatchObject({
      type: 'CONSUMABLE',
      presentationId: entryId,
      unitMeasureId: entryId,
      base: null,
      height: null,
      expectedVersion: 7,
    });
    await page.route(`**/api/admin/catalogs/materials/${entryId}`, async (route) => {
      expect(route.request().method()).toBe('DELETE');
      store.set('materials', []);
      await route.fulfill({ json: { code: 'DELETED_CATALOG_ENTRY', data: { id: entryId } } });
    });
    await page.getByRole('button', { name: 'Eliminar artículo', exact: true }).click();
    const removal = page.getByRole('dialog', { name: /Eliminar artículo/ });
    await removal.getByRole('button', { name: 'Confirmar eliminación' }).click();
    await expect(removal).toBeHidden();
    await expect(page.getByRole('button', { name: 'Eliminar artículo', exact: true })).toHaveCount(
      0,
    );
    await page.goto('/catalogos/roles');
    await expect(
      page.getByRole('heading', { name: 'Acceso no permitido', exact: true }),
    ).toBeVisible();
  },
);

test('Artículos combina filtros en servidor, reinicia la página y limpia la búsqueda', async ({
  page,
}) => {
  const { store, reads } = await mockCatalogs(page, ['material-catalogs:manage']);
  store.set('presentations', [{ id: entryId, name: 'PIEZA', version: 0, isActive: false }]);
  store.set('unit-measures', [
    { id: entryId, name: 'PIEZA', symbol: 'PZA.', version: 0, isActive: true },
  ]);
  store.set(
    'materials',
    Array.from({ length: 12 }, (_, index) => ({
      id: `article-${index}`,
      name: `Artículo ${index + 1}`,
      version: 0,
      type: index === 0 ? 'CONSUMABLE' : 'MATERIAL',
      presentationId: entryId,
      presentation: { name: 'PIEZA' },
      unitMeasureId: entryId,
      unitMeasure: { name: 'PIEZA', symbol: 'PZA.' },
      _count: { supplierMaterials: index === 0 ? 0 : 1 },
      base: null,
      height: null,
    })),
  );
  const lastArticles = () =>
    reads.filter(({ pathname }) => pathname.endsWith('/materials')).at(-1)?.searchParams;
  await page.goto('/almacen/articulos');
  await expect(page.getByText('Registros encontrados: 12', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(page.getByText('Registros 11–12 de 12', { exact: true })).toBeVisible();

  await page.getByRole('combobox', { name: 'Filtrar por tipo', exact: true }).press('ArrowDown');
  await page.getByRole('option', { name: 'Consumible', exact: true }).click();
  await chooseOption(page, 'Filtrar por presentación', 'PIEZA');
  await chooseOption(page, 'Filtrar por unidad de medida', 'PIEZA (PZA.)');
  await page.getByRole('textbox', { name: 'Buscar por nombre', exact: true }).fill('Artículo');
  expect(lastArticles()?.get('start')).toBe('10');

  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByText('Registros encontrados: 1', { exact: true })).toBeVisible();
  expect(Object.fromEntries(lastArticles()!)).toMatchObject({
    start: '0',
    search: 'Artículo',
    type: 'CONSUMABLE',
    presentationId: entryId,
    unitMeasureId: entryId,
  });

  await page.getByRole('button', { name: 'Limpiar filtros', exact: true }).click();
  await expect(page.getByText('Registros encontrados: 12', { exact: true })).toBeVisible();
  expect(Object.fromEntries(lastArticles()!)).toEqual({ start: '0', search: '', length: '10' });
});
