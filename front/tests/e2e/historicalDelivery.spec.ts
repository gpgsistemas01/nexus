import { expect, test } from '@playwright/test';
import { mockIssues } from './issueFixtures.js';
import { issuePermissions } from '../fixtures/issues.js';
import { ids } from '../fixtures/inventory.js';
import { historicalPreview, historicalReceipt } from '../fixtures/historicalDelivery.js';

for (const width of [1280, 600, 599, 390]) {
  test(
    `entregas históricas: selección, declaración y recuperación a ${width}px`,
    { tag: width === 1280 ? '@essential' : [] },
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockIssues(page, [...issuePermissions, 'issues:reconcile']);
      const writes: Record<string, unknown>[] = [];
      let previewCutoffDate = '';
      await page.route('**/api/warehouse/historical-deliveries/materials/**', async (route) => {
        if (route.request().method() === 'GET') {
          previewCutoffDate = new URL(route.request().url()).searchParams.get('cutoffDate') ?? '';
          return route.fulfill({
            json: { preview: { ...historicalPreview(), cutoffDate: previewCutoffDate } },
          });
        }
        writes.push(route.request().postDataJSON());
        if (writes.length === 1) return route.abort('failed');
        return route.fulfill({
          json: {
            code: 'HISTORICAL_DELIVERY_COMPLETED',
            receipt: historicalReceipt(),
            replayed: true,
          },
        });
      });
      await page.goto('/salidas/materiales');
      await page
        .getByRole('button', { name: 'Registrar entregas históricas', exact: true })
        .click();
      let dialog = page.getByRole('dialog', { name: 'Registrar entregas históricas', exact: true });
      await expect(
        dialog.getByText(/Selecciona sólo salidas que ya se entregaron por completo/),
      ).toBeVisible();
      await expect(dialog.getByText('Registros 1–1 de 1', { exact: true })).toBeVisible();
      const motive = dialog.getByLabel('Motivo de la regularización', { exact: true });
      await expect(motive).toBeVisible();
      expect(
        await motive.evaluate((input) =>
          Boolean(
            input.compareDocumentPosition(input.closest('form')!.querySelector('.table-frame')!) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        ),
      ).toBe(true);
      await expect(dialog.getByText('1 registro en esta página', { exact: true })).toHaveCount(0);
      await expect(dialog.getByLabel('Fecha y hora de corte')).toHaveCount(0);
      await expect(dialog.getByLabel('Fecha real de entrega (opcional)')).toHaveCount(0);
      if (width < 600) {
        const cards = dialog.locator('.responsive-table-cards');
        await expect(cards).toBeVisible();
        await expect(dialog.getByRole('table')).toBeHidden();
        await expect(
          cards.getByText(/Lona · Por registrar 3 · Registradas 2 · Devueltas 1/),
        ).toBeVisible();
      } else {
        const table = dialog.getByRole('table', {
          name: 'Salidas pendientes y parcialmente surtidas',
        });
        await expect(table).toBeVisible();
        await expect(table.getByRole('columnheader', { name: 'Folio' })).toHaveCSS(
          'text-align',
          'center',
        );
        await expect(table.getByRole('cell', { name: 'SMA-HIST-001', exact: true })).toHaveCSS(
          'text-align',
          'start',
        );
        await expect(table.getByRole('cell', { name: '120010' })).toHaveCSS('text-align', 'center');
        await expect(dialog.locator('.responsive-table-cards')).toBeHidden();
        await expect(
          table.getByText(/Lona · Por registrar 3 · Registradas 2 · Devueltas 1/),
        ).toBeVisible();
        if (width < 900) {
          await expect(
            dialog.getByRole('button', { name: 'Desplazar tabla a la derecha' }),
          ).toBeVisible();
          await expect(dialog.locator('.table-frame__scroll-controls')).toBeVisible();
        }
      }
      await dialog.getByRole('checkbox', { name: 'Seleccionar salidas de esta página' }).check();
      const rowCheckbox = dialog.getByRole('checkbox', {
        name: 'Seleccionar salida SMA-HIST-001',
        exact: true,
      });
      await expect(rowCheckbox).toBeChecked();
      await expect(dialog.getByText('1 de 100 salidas seleccionadas.')).toBeVisible();
      await dialog.getByRole('checkbox', { name: 'Desmarcar salidas de esta página' }).uncheck();
      await expect(rowCheckbox).not.toBeChecked();
      await dialog.getByRole('checkbox', { name: /SMA-HIST-001/ }).check();
      await dialog
        .getByLabel('Motivo de la regularización', { exact: true })
        .fill('Entrega física comprobada');
      const submit = dialog.getByRole('button', {
        name: 'Registrar entregas seleccionadas',
        exact: true,
      });
      await expect(submit).toBeDisabled();
      await dialog
        .getByRole('checkbox', { name: /Confirmo que las salidas seleccionadas/ })
        .check();
      await expect(submit).toBeEnabled();
      expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      await dialog.screenshot({
        path: test.info().outputPath('historical-delivery-review.png'),
        animations: 'disabled',
      });
      await submit.click();
      await expect(
        dialog.getByRole('button', { name: 'Revisar y reintentar registro', exact: true }),
      ).toBeVisible();
      await page.reload();
      await page
        .getByRole('button', { name: 'Registrar entregas históricas', exact: true })
        .click();
      dialog = page.getByRole('dialog', { name: 'Registrar entregas históricas', exact: true });
      await dialog
        .getByRole('button', { name: 'Revisar y reintentar registro', exact: true })
        .click();
      await expect(
        dialog.getByText(/Se regularizó 1 salida. Las existencias siguen sin cambios/),
      ).toBeVisible();
      expect(writes).toHaveLength(2);
      expect(writes[1]).toEqual(writes[0]);
      expect(writes[0]).toMatchObject({
        cutoffDate: previewCutoffDate,
        deliveredAt: null,
        declaredDelivered: true,
        documents: [{ id: historicalPreview().documents[0]!.id, revision: 'a'.repeat(64) }],
      });
    },
  );
}

for (const width of [1280, 390]) {
  test(`histórico pagina 101 salidas en bloques de 100 y muestra sus contadores a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockIssues(page, [...issuePermissions, 'issues:reconcile']);
    const documents = Array.from({ length: 101 }, (_, index) => ({
      ...historicalPreview().documents[0]!,
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      referenceNumber: `HIST-${index + 1}`,
    }));
    await page.route('**/api/warehouse/historical-deliveries/materials/**', async (route) => {
      const query = new URL(route.request().url()).searchParams;
      const currentPage = Number(query.get('page'));
      await route.fulfill({
        json: {
          preview: {
            ...historicalPreview(),
            cutoffDate: query.get('cutoffDate'),
            page: currentPage,
            total: 101,
            hasMore: currentPage === 1,
            documents: documents.slice((currentPage - 1) * 100, currentPage * 100),
          },
        },
      });
    });
    await page.goto('/salidas/materiales');
    await page.getByRole('button', { name: 'Registrar entregas históricas', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Registrar entregas históricas', exact: true });
    await expect(dialog.getByText('Registros 1–100 de 101', { exact: true })).toBeVisible();
    await expect(dialog.getByText('100 registros en esta página', { exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('checkbox', { name: /^Seleccionar salida HIST-/ })).toHaveCount(
      100,
    );
    await dialog.getByRole('checkbox', { name: 'Seleccionar salida HIST-1', exact: true }).check();
    await dialog.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(dialog.getByText('Registros 101–101 de 101', { exact: true })).toBeVisible();
    await expect(dialog.getByText('1 registro en esta página', { exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
    await expect(dialog.getByText('1 de 100 salidas seleccionadas.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Anterior', exact: true }).click();
    await expect(
      dialog.getByRole('checkbox', { name: 'Seleccionar salida HIST-1', exact: true }),
    ).toBeChecked();
    const selectPage = dialog.getByRole('checkbox', { name: 'Seleccionar salidas de esta página' });
    await selectPage.click();
    await expect(dialog.getByText(/100 de 100 salidas seleccionadas/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Siguiente', exact: true }).click();
    const lastRow = dialog.getByRole('checkbox', {
      name: 'Seleccionar salida HIST-101',
      exact: true,
    });
    await expect(lastRow).toBeDisabled();
    await expect(lastRow).not.toBeChecked();
    await expect(selectPage).toBeDisabled();
    const firstRow = dialog.getByRole('checkbox', {
      name: 'Seleccionar salida HIST-1',
      exact: true,
    });
    await dialog.getByRole('button', { name: 'Anterior', exact: true }).click();
    await firstRow.uncheck();
    await dialog.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(lastRow).toBeEnabled();
    await selectPage.check();
    await expect(lastRow).toBeChecked();
    await dialog.getByRole('button', { name: 'Anterior', exact: true }).click();
    const mixedPage = dialog.getByRole('checkbox', { name: 'Desmarcar salidas de esta página' });
    await expect(mixedPage).toHaveAttribute('aria-checked', 'mixed');
    await mixedPage.click();
    await expect(dialog.getByText('1 de 100 salidas seleccionadas.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Siguiente', exact: true }).click();
    await expect(lastRow).toBeChecked();
    await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page.route('**/api/warehouse/historical-deliveries/materials/**', async (route) => {
      const query = new URL(route.request().url()).searchParams;
      await route.fulfill({
        json: {
          preview: {
            ...historicalPreview(),
            cutoffDate: query.get('cutoffDate'),
            total: 0,
            documents: [],
          },
        },
      });
    });
    await page.getByRole('button', { name: 'Registrar entregas históricas', exact: true }).click();
    await expect(dialog.getByText('Registros 0–0 de 0', { exact: true })).toBeVisible();
    await expect(dialog.getByText('0 registros en esta página', { exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled();
  });
}

test(
  'surtir no concede el permiso de regularización histórica',
  { tag: '@essential' },
  async ({ page }) => {
    await mockIssues(page);
    await page.goto('/salidas/materiales');
    await expect(
      page.getByRole('button', { name: 'Registrar entregas históricas', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Surtir salida', exact: true })).toBeVisible();
  },
);

test('la devolución de una entrega histórica exige declarar la entrada física actual', async ({
  page,
}) => {
  const { docs, writes } = await mockIssues(page, issuePermissions, 'Surtido');
  Object.assign(docs.materials, {
    historicalDeliveryBatch: {
      id: ids.offer,
      reason: 'Entrega antigua comprobada',
      cutoffDate: '2026-10-31T18:00:00Z',
      deliveredAt: null,
      createdAt: '2026-11-01T18:00:00Z',
      user: { name: 'Sistemas' },
    },
  });
  await page.goto('/salidas/materiales');
  await page.getByRole('button', { name: 'Consultar salida', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: /^Consultar salida/ }).getByRole('region', {
      name: 'Edición',
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole('dialog', { name: /^Consultar salida de materiales - Folio SAL-001$/ })
      .getByText('Regularizada por entrega histórica', { exact: true }),
  ).toBeVisible();
  const totals = page.getByRole('dialog').getByLabel('Totales de salida');
  await expect(totals).toContainText('Total solicitado$20,000.00');
  await expect(totals).toContainText('Total entregado netoSin verificar');
  await expect(
    page.getByRole('dialog').getByRole('cell', { name: 'Sin verificar', exact: true }),
  ).toHaveCount(3);
  await page.getByRole('button', { name: 'Devolver detalle de salida', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Devolver detalle de salida', exact: true });
  await dialog.getByLabel('Cantidad a devolver', { exact: true }).fill('1');
  await dialog.getByRole('button', { name: 'Devolver', exact: true }).click();
  await expect(
    dialog.getByText('Confirma la entrada física actual al almacén.', { exact: true }),
  ).toBeVisible();
  expect(writes).toHaveLength(0);
  await dialog
    .getByRole('checkbox', {
      name: 'Confirmo que esta cantidad está entrando físicamente al almacén ahora.',
      exact: true,
    })
    .check();
  await dialog.getByRole('button', { name: 'Devolver', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(writes[0]!.data).toMatchObject({ returnQuantity: 1, physicalReturnConfirmed: true });
});
