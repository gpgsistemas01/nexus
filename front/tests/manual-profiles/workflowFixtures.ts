import type { Page } from '@playwright/test';
import { pageOf } from '../fixtures/inventory.js';
import { clientData } from '../fixtures/records.js';

export const mockWorkflowCapture = async (page: Page, filename: string) => {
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
  if (filename === '23c-issue-external-provider.png')
    await page.route('**/api/warehouse/issue-external-providers?**', (route) =>
      route.fulfill({
        json: pageOf([{ id: '11111111-1111-4111-8111-111111111111', name: 'Taller externo' }]),
      }),
    );
};
