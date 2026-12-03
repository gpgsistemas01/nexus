import type { Page } from '@playwright/test';
import type { IssueResource } from '../../src/modules/issues/issue.js';
import { ISSUE_RETURN_CONDITIONS } from '@nexus/issue-statuses';
import { mockWarehouse } from './warehouseFixtures.js';
import { issueFor, issuePermissions, departmentId } from '../fixtures/issues.js';
import { material, waste, pageOf } from '../fixtures/inventory.js';
import { historicalPreview } from '../fixtures/historicalDelivery.js';
import { clientData, personData } from '../fixtures/records.js';

type IssueFixture = ReturnType<typeof issueFor>;
type MockIssue = Omit<IssueFixture, 'details'> & { details: IssueFixture['details'][number][] };

export const openIssueMode = async (page: Page, action: 'Editar' | 'Surtir salida') => {
  await page.getByRole('button', { name: 'Consultar salida', exact: true }).first().click();
  const view = page.getByRole('dialog', { name: /^Consultar salida/ });
  await view.getByRole('button', { name: action, exact: true }).click();
};

export const mockIssues = async (
  page: Page,
  permissions = issuePermissions,
  state = 'Pendiente',
  departmentName = 'SISTEMAS',
  returnedQuantity = 0,
) => {
  await mockWarehouse(page, permissions);
  await page.route('**/api/warehouse/issue-external-providers?**', (route) =>
    route.fulfill({
      json: pageOf([
        {
          id: 'external-provider-example',
          version: 1,
          name: 'Proveedor externo de ejemplo',
          isActive: true,
          department: { id: departmentId, name: departmentName },
        },
      ]),
    }),
  );
  const reads: URL[] = [];
  const reports: URL[] = [];
  const writes: { url: URL; method: string; data: Record<string, unknown> }[] = [];
  const docs: Record<IssueResource, MockIssue> = {
    materials: issueFor('materials'),
    consumables: issueFor('consumables'),
    wastes: issueFor('wastes'),
  };
  for (const doc of Object.values(docs)) {
    doc.departmentName = departmentName;
    doc.fulfillmentStatus.name = state;
    if (state === 'Surtido' || state === 'Cancelado') {
      doc.details[0]!.isSupplied = true;
      doc.details[0]!.suppliedQuantity = '2';
      doc.details[0]!.returnedQuantity = state === 'Cancelado' ? '2' : String(returnedQuantity);
      doc.details[0]!.fulfillmentStatus.name = state;
      if (state === 'Cancelado') doc.status.name = 'Cancelada';
    } else if (state === 'Surtido parcial') {
      doc.details[0]!.suppliedQuantity = '1';
      doc.details[0]!.fulfillmentStatus.name = state;
    }
  }
  await page.route('**/api/sales/clients?**', (route) =>
    route.fulfill({ json: pageOf([clientData]) }),
  );
  await page.route('**/api/admin/departments?**', (route) =>
    route.fulfill({ json: pageOf([{ id: departmentId, name: departmentName }]) }),
  );
  await page.route('**/api/admin/persons?**', (route) =>
    route.fulfill({ json: pageOf([personData]) }),
  );
  await page.route('**/api/warehouse/fulfillment-statuses?**', (route) =>
    route.fulfill({
      json: pageOf(
        ['Pendiente', 'Surtido parcial', 'Surtido', 'Cancelado'].map((name, index) => ({
          id: index ? `${departmentId.slice(0, -1)}${index + 1}` : departmentId,
          name,
        })),
      ),
    }),
  );
  await page.route(/\/api\/warehouse\/(materials|consumables|wastes)\?/, (route) => {
    const resource = new URL(route.request().url()).pathname.split('/').pop();
    return route.fulfill({
      json: pageOf<Record<string, unknown>>(
        resource === 'wastes'
          ? [waste]
          : [
              {
                ...material,
                material: {
                  ...material.material,
                },
              },
            ],
      ),
    });
  });
  await page.route(
    /\/api\/warehouse\/(goods-issues\/(materials|consumables)|waste-issues)(\/|\?|$)/,
    (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const resource = url.pathname.includes('waste-issues')
        ? 'wastes'
        : url.pathname.includes('/consumables')
          ? 'consumables'
          : 'materials';
      const doc = docs[resource];
      const endpoint =
        resource === 'wastes'
          ? '/api/warehouse/waste-issues'
          : `/api/warehouse/goods-issues/${resource}`;
      if (req.method() === 'GET') {
        reads.push(url);
        if (url.pathname === endpoint) {
          const someReturned = doc.details.some((detail) => Number(detail.returnedQuantity) > 0);
          const allReturned = doc.details.every(
            (detail) => Number(detail.returnedQuantity) >= Number(detail.suppliedQuantity),
          );
          const returnCondition = !someReturned
            ? ISSUE_RETURN_CONDITIONS.NONE
            : allReturned
              ? ISSUE_RETURN_CONDITIONS.TOTAL
              : ISSUE_RETURN_CONDITIONS.PARTIAL;
          return route.fulfill({ json: pageOf([{ ...doc, returnCondition }]) });
        }
        return route.fulfill({
          json: { [resource === 'wastes' ? 'wasteIssue' : 'goodsIssue']: doc },
        });
      }
      const data = req.postDataJSON() as Record<string, unknown>;
      writes.push({ url, method: req.method(), data });
      if (req.method() === 'PATCH' && Array.isArray(data.removedDetailIds)) {
        const template = doc.details[0]!;
        doc.details = doc.details.filter(
          ({ id }) => !(data.removedDetailIds as string[]).includes(id),
        );
        for (const detail of data.details as { quantity: number }[]) {
          doc.details.push({
            ...template,
            id: crypto.randomUUID(),
            quantity: String(detail.quantity),
            isSupplied: false,
            suppliedQuantity: '0',
            returnedQuantity: '0',
            projectConvertedQuantity: null,
            convertedQuantityDifference: null,
            fulfillmentStatus: { name: 'Pendiente' },
          });
        }
        doc.observations = String(data.observations);
        doc.fulfillmentStatus.name = doc.details.every((row) => row.isSupplied)
          ? 'Surtido'
          : doc.details.some((row) => Number(row.suppliedQuantity) > 0)
            ? 'Surtido parcial'
            : 'Pendiente';
      }
      if (url.pathname.endsWith('/details')) {
        for (const change of data.details as {
          id: string;
          quantityToSupply: number;
          projectConvertedQuantity: number;
        }[]) {
          const line = doc.details.find((row) => row.id === change.id)!;
          line.suppliedQuantity = String(Number(line.suppliedQuantity) + change.quantityToSupply);
          line.isSupplied = Number(line.suppliedQuantity) >= Number(line.quantity);
          line.projectConvertedQuantity = String(change.projectConvertedQuantity);
          line.convertedQuantityDifference = String(
            Number(line.convertedQuantity) - change.projectConvertedQuantity,
          );
          line.fulfillmentStatus.name = line.isSupplied ? 'Surtido' : 'Surtido parcial';
        }
        doc.fulfillmentStatus.name = doc.details.every((row) => row.isSupplied)
          ? 'Surtido'
          : 'Surtido parcial';
      }
      if (url.pathname.endsWith('/returns')) {
        const line = doc.details.find((detail) => url.pathname.includes(`/details/${detail.id}/`))!;
        line.returnedQuantity = String(Number(line.returnedQuantity) + Number(data.returnQuantity));
      }
      const code =
        resource === 'wastes'
          ? req.method() === 'POST'
            ? 'CREATED_WASTE_ISSUE'
            : 'UPDATED_WASTE_ISSUE'
          : req.method() === 'POST'
            ? 'CREATED_GOODS_ISSUE'
            : 'UPDATED_GOODS_ISSUE';
      return route.fulfill({ json: { code } });
    },
  );
  for (const [resource, prefix] of [
    ['materials', 'SMA'],
    ['consumables', 'SCO'],
    ['wastes', 'SME'],
  ]) {
    await page.route(`**/api/warehouse/historical-deliveries/${resource}/preview?**`, (route) => {
      const query = new URL(route.request().url()).searchParams;
      const candidate = historicalPreview();
      return route.fulfill({
        json: {
          preview: {
            ...candidate,
            resource,
            cutoffDate: query.get('cutoffDate'),
            page: Number(query.get('page') ?? 1),
            documents: candidate.documents.map((item) => ({
              ...item,
              referenceNumber: `${prefix}-2026-001`,
              departmentName,
            })),
          },
        },
      });
    });
  }
  await page.route('**/api/warehouse/reports/**/excel?**', (route) => {
    reports.push(new URL(route.request().url()));
    return route.fulfill({
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body: 'mock-excel',
    });
  });
  return { reads, reports, writes, docs };
};
