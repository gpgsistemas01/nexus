import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import pg from 'pg';
import { resolveDatabaseUrl } from '../../../src/lib/databaseUrl.js';

const migration = readFileSync(new URL('../../../prisma/migrations/20261201130000_assign_external_issue_provider_departments/migration.sql', import.meta.url), 'utf8');

it('asigna sólo el área comprobable y conserva los solicitantes externos históricos', async () => {
    const connection = new pg.Client({ connectionString: resolveDatabaseUrl({ nodeEnv: 'test', preferDirectUrl: true }) });
    await connection.connect();
    try {
        await connection.query(`
            CREATE TEMP TABLE "Department" (id UUID PRIMARY KEY);
            CREATE TEMP TABLE "IssueExternalProvider" (id UUID PRIMARY KEY, name TEXT NOT NULL);
            CREATE TEMP TABLE "GoodsIssue" (
                "departmentId" UUID NOT NULL,
                "requesterId" UUID,
                "requesterName" TEXT NOT NULL,
                "externalIssueContactId" UUID,
                "externalIssueProviderId" UUID,
                "externalIssueProviderName" TEXT,
                CONSTRAINT "GoodsIssue_requester_kind" CHECK (
                    "requesterId" IS NOT NULL OR "externalIssueContactId" IS NOT NULL
                )
            );
            CREATE TEMP TABLE "WasteIssue" (LIKE "GoodsIssue");
            ALTER TABLE "WasteIssue" ADD CONSTRAINT "WasteIssue_requester_kind" CHECK (
                "requesterId" IS NOT NULL OR "externalIssueContactId" IS NOT NULL
            );
        `);

        const { rows: [firstArea, secondArea] } = await connection.query(`
            INSERT INTO "Department" VALUES (gen_random_uuid()), (gen_random_uuid()) RETURNING id
        `);
        const { rows: [agreed, mixed] } = await connection.query(`
            INSERT INTO "IssueExternalProvider" VALUES
                (gen_random_uuid(), 'Historial coincidente'),
                (gen_random_uuid(), 'Historial mixto'),
                (gen_random_uuid(), 'Sin salidas')
            RETURNING id, name
        `);
        for (const [table, mixedArea] of [['GoodsIssue', firstArea.id], ['WasteIssue', secondArea.id]]) {
            await connection.query(`
                INSERT INTO "${table}" ("departmentId", "requesterName", "externalIssueContactId", "externalIssueProviderId", "externalIssueProviderName") VALUES
                    ($1, 'Contacto anterior', gen_random_uuid(), $2, $3),
                    ($4, 'Otro contacto', gen_random_uuid(), $5, $6)
            `, [firstArea.id, agreed.id, agreed.name, mixedArea, mixed.id, mixed.name]);
        }
        const { rows: historicalIssues } = await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "requesterName"');

        await connection.query(migration);
        const { rows: providers } = await connection.query('SELECT name, "departmentId" FROM "IssueExternalProvider" ORDER BY name');
        expect(providers).toEqual([
            { name: agreed.name, departmentId: firstArea.id },
            { name: mixed.name, departmentId: null },
            { name: 'Sin salidas', departmentId: null }
        ]);
        expect((await connection.query('SELECT * FROM "GoodsIssue" ORDER BY "requesterName"')).rows).toEqual(historicalIssues);

        const { rows: [issue] } = await connection.query(`
            INSERT INTO "WasteIssue" ("departmentId", "requesterName", "externalIssueProviderId", "externalIssueProviderName")
            VALUES ($1, $2, $3, $2)
            RETURNING "requesterId", "externalIssueContactId", "requesterName"
        `, [firstArea.id, agreed.name, agreed.id]);
        expect(issue).toEqual({ requesterId: null, externalIssueContactId: null, requesterName: agreed.name });
    } finally {
        await connection.end();
    }
});
