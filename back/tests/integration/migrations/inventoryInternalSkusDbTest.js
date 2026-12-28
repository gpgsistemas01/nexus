import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import pg from 'pg';
import { resolveDatabaseUrl } from '../../../src/lib/databaseUrl.js';

const migration = readFileSync(new URL(
    '../../../prisma/migrations/20261218150000_add_inventory_internal_skus/migration.sql', import.meta.url
), 'utf8');
const requiredSkuMigration = readFileSync(new URL(
    '../../../prisma/migrations/20261228180000_require_material_sku/migration.sql', import.meta.url
), 'utf8');

it('asigna SKU únicos a registros históricos y nuevos sin sustituir claves ni saldos', async () => {
    const db = new pg.Client({ connectionString: resolveDatabaseUrl({ nodeEnv: 'test', preferDirectUrl: true }) });
    const schema = `sku_${randomUUID().replaceAll('-', '')}`;
    await db.connect();
    try {
        await db.query(`CREATE SCHEMA ${schema}; SET search_path TO ${schema};
            CREATE TABLE "Material" (id int PRIMARY KEY, sku text, version int NOT NULL);
            CREATE UNIQUE INDEX "Material_sku_key" ON "Material"(sku);
            CREATE TABLE "SupplierMaterial" (id int PRIMARY KEY, sku text, stock int, cost int);
            INSERT INTO "Material" VALUES (1, 'ART-ANTERIOR', 3), (2, NULL, 1);
            INSERT INTO "SupplierMaterial" VALUES (1, 'OFERTA-ANTERIOR', 5, 99), (2, NULL, 0, 13);`);
        await db.query(migration);
        await db.query(`INSERT INTO "Material" VALUES (3, NULL, 0);
            INSERT INTO "SupplierMaterial" VALUES (3, NULL, 2, 21);`);
        const articles = (await db.query('SELECT * FROM "Material" ORDER BY id')).rows;
        const offers = (await db.query('SELECT * FROM "SupplierMaterial" ORDER BY id')).rows;
        expect(articles).toMatchObject([{ sku: 'ART-ANTERIOR', version: 3 }, { sku: null, version: 1 }, { sku: null, version: 0 }]);
        expect(offers).toMatchObject([
            { sku: 'OFERTA-ANTERIOR', stock: 5, cost: 99 }, { sku: null, stock: 0, cost: 13 }, { sku: null, stock: 2, cost: 21 }
        ]);
        for (const [rows, pattern] of [[articles, /^NX-ART-\d{6,}$/], [offers, /^NX-INV-\d{6,}$/]]) {
            expect(new Set(rows.map(row => row.internalSku)).size).toBe(3);
            expect(rows.every(row => pattern.test(row.internalSku))).toBe(true);
        }
        await db.query(`SELECT setval('material_internal_sku_seq', 999999)`);
        const { rows } = await db.query('INSERT INTO "Material" VALUES (4, NULL, 0) RETURNING "internalSku"');
        expect(rows[0].internalSku).toBe('NX-ART-1000000');
        await expect(db.query('UPDATE "Material" SET "internalSku" = $1 WHERE id = 4', [articles[0].internalSku]))
            .rejects.toMatchObject({ code: '23505' });

        await db.query(`UPDATE "Material" SET "internalSku" = '  ' WHERE id = 4`);
        await db.query(requiredSkuMigration);
        const { rows: migrated } = await db.query('SELECT * FROM "Material" ORDER BY id');
        expect(migrated).toEqual([
            ...articles.map(({ sku, internalSku, ...article }) => ({
                ...article, sku: internalSku, legacyBarcode: sku
            })),
            { id: 4, version: 0, sku: 'NX-ART-1000001', legacyBarcode: null }
        ]);
        const inserted = await db.query('INSERT INTO "Material" (id, version) VALUES (5, 0) RETURNING sku');
        expect(inserted.rows[0].sku).toBe('NX-ART-1000002');
        for (const [sku, code] of [[null, '23502'], ['  ', '23514'], [articles[0].internalSku, '23505']]) {
            await expect(db.query('INSERT INTO "Material" (id, sku, version) VALUES (6, $1, 0)', [sku]))
                .rejects.toMatchObject({ code });
        }
    } finally {
        await db.query('ROLLBACK');
        await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
        await db.end();
    }
});
