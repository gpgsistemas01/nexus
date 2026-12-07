import type { Page } from '@playwright/test';
import { pageOf } from '../fixtures/inventory.js';
import { clientData } from '../fixtures/records.js';

const externalProviders = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    version: 1,
    name: 'Proveedor externo Router',
    isActive: true,
    department: {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'ROUTER',
      isActive: true,
    },
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    version: 1,
    name: 'Proveedor externo Instalaciones',
    isActive: true,
    department: {
      id: '44444444-4444-4444-8444-444444444444',
      name: 'INSTALACIONES',
      isActive: true,
    },
  },
];

export const mockWorkflowCapture = async (page: Page, filename: string) => {
  if (
    filename === '10a-external-providers-list.png' ||
    filename === '10b-external-providers-edit.png'
  )
    await page.route('**/api/warehouse/issue-external-providers?**', (route) =>
      route.fulfill({
        json: pageOf(externalProviders.filter(({ department }) => department.name === 'ROUTER')),
      }),
    );

  if (filename === '16a-client-duplicates.png') {
    const target = { ...clientData, name: 'José García', advisorName: null, issues: 0 };
    const source = {
      ...target,
      id: '99999999-9999-4999-8999-999999999999',
      name: 'Jose Garcia',
      issues: 1,
    };
    await page.route('**/api/sales/clients/duplicates?**', (route) =>
      route.fulfill({ json: { groups: [[target, source]], hasMore: false } }),
    );
    for (const [duplicate, preserved] of [
      [source, target],
      [target, source],
    ] as const)
      await page.route(`**/api/sales/clients/${duplicate.id}/merge-preview?**`, (route) =>
        route.fulfill({
          json: {
            source: duplicate,
            target: preserved,
            revision: 'a'.repeat(64),
            counts: { materials: 1, consumables: 0, wastes: 0 },
            issues: [
              { id: source.id, folio: 'SMA-2026-1', before: duplicate.name, after: preserved.name },
            ],
          },
        }),
      );
  }
  if (filename === '23c-issue-external-provider.png') {
    await page.route('**/api/admin/departments?**', (route) =>
      route.fulfill({
        json: pageOf(externalProviders.map(({ department }) => department)),
      }),
    );
    await page.route('**/api/warehouse/issue-external-providers?**', (route) => {
      const departmentId = new URL(route.request().url()).searchParams.get('departmentId');
      const provider = externalProviders.find((entry) => entry.department.id === departmentId);
      return route.fulfill({ json: pageOf(provider ? [provider] : []) });
    });
  }
};
