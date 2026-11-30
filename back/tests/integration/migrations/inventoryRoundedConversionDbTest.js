import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import pg from 'pg';
import { resolveDatabaseUrl } from '../../../src/lib/databaseUrl.js';

const migration = readFileSync(new URL('../../../prisma/migrations/20261128120000_store_rounded_inventory_conversion/migration.sql', import.meta.url), 'utf8');

it('calcula el saldo de consulta para los registros existentes y sus cambios', async () => {
    const connection = new pg.Client({ connectionString: resolveDatabaseUrl({ nodeEnv: 'test', preferDirectUrl: true }) });
    await connection.connect();
    try {
        await connection.query(`
            CREATE TEMP TABLE "SupplierMaterial" ("convertedQuantity" DECIMAL(18, 6) NOT NULL DEFAULT 0);
            CREATE TEMP TABLE "Waste" ("convertedQuantity" DECIMAL(18, 6) NOT NULL DEFAULT 0);
            INSERT INTO "SupplierMaterial" ("convertedQuantity") VALUES (0.014400);
            INSERT INTO "Waste" ("convertedQuantity") VALUES (999999999999.995000);
        `);
        await connection.query(migration);
        expect((await connection.query('SELECT * FROM "SupplierMaterial"')).rows).toEqual([
            { convertedQuantity: '0.014400', convertedQuantityRounded: '0.01' }
        ]);
        expect((await connection.query('SELECT * FROM "Waste"')).rows).toEqual([
            { convertedQuantity: '999999999999.995000', convertedQuantityRounded: '1000000000000.00' }
        ]);
        await connection.query('UPDATE "SupplierMaterial" SET "convertedQuantity" = "convertedQuantity" - 0.014400');
        expect((await connection.query('SELECT * FROM "SupplierMaterial"')).rows).toEqual([
            { convertedQuantity: '0.000000', convertedQuantityRounded: '0.00' }
        ]);
        expect((await connection.query('INSERT INTO "Waste" DEFAULT VALUES RETURNING "convertedQuantityRounded"')).rows)
            .toEqual([{ convertedQuantityRounded: '0.00' }]);
    } finally {
        await connection.end();
    }
});
