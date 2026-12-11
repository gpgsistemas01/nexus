import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import pg from 'pg';

import { resolveDatabaseUrl } from '../../../src/lib/databaseUrl.js';

const migration = readFileSync(new URL(
  '../../../prisma/migrations/20261210143000_merge_number_unit_material_names/migration.sql',
  import.meta.url
), 'utf8');

const createTempTables = async connection => {
  await connection.query(`
    CREATE TEMP TABLE "Material" (
      "id" uuid PRIMARY KEY,
      "name" varchar(200) NOT NULL,
      "sku" varchar(200),
      "presentationId" uuid NOT NULL,
      "unitMeasureId" uuid NOT NULL,
      "base" decimal(18,6),
      "height" decimal(18,6),
      "type" text NOT NULL,
      "version" integer NOT NULL DEFAULT 0
    );
    CREATE TEMP TABLE "SupplierMaterial" (
      "id" uuid PRIMARY KEY,
      "materialId" uuid NOT NULL,
      "supplierId" uuid NOT NULL,
      "currentStock" decimal(18,6) NOT NULL DEFAULT 0,
      "convertedQuantity" decimal(18,6) NOT NULL DEFAULT 0,
      "maxUnitCost" decimal(18,6),
      "minStock" decimal(18,6) NOT NULL DEFAULT 0,
      "isActive" boolean NOT NULL DEFAULT true,
      "sku" varchar(50),
      "version" integer NOT NULL DEFAULT 0
    );
    CREATE TEMP TABLE "GoodsReceiptDetail" ("materialId" uuid);
    CREATE TEMP TABLE "GoodsIssueDetail" ("materialId" uuid);
    CREATE TEMP TABLE "MovementDetail" ("materialId" uuid);
    CREATE TEMP TABLE "StockAdjustmentDetail" ("materialId" uuid);
    CREATE TEMP TABLE "GoodsReceiptDetailChange" (
      "previousMaterialId" uuid,
      "correctedMaterialId" uuid
    );
    CREATE TEMP TABLE "GoodsIssueReturn" ("materialId" uuid);
    CREATE TEMP TABLE "Waste" ("sourceMaterialId" uuid);
    CREATE TEMP TABLE "WasteStockAdjustmentDetail" ("materialId" uuid);
    CREATE TEMP TABLE "WasteMovementDetail" ("wasteId" uuid);
  `);
};

const withTable = async callback => {
  const connection = new pg.Client({
    connectionString: resolveDatabaseUrl({ nodeEnv: 'test', preferDirectUrl: true })
  });
  await connection.connect();
  try {
    await createTempTables(connection);
    await callback(connection);
  } finally {
    await connection.end();
  }
};

describe('consolidación migratoria de nombres número-unidad', () => {
  it('une 3 mm y 3mm, conserva el nombre con espacio y suma la oferta', async () => {
    await withTable(async connection => {
      const presentationId = '11111111-1111-1111-1111-111111111111';
      const unitMeasureId = '22222222-2222-2222-2222-222222222222';
      const supplierId = '33333333-3333-3333-3333-333333333333';
      const canonicalId = '44444444-4444-4444-4444-444444444444';
      const duplicateId = '55555555-5555-5555-5555-555555555555';
      const canonicalOfferId = '66666666-6666-6666-6666-666666666666';
      const duplicateOfferId = '77777777-7777-7777-7777-777777777777';

      await connection.query(`
        INSERT INTO "Material"
          ("id","name","presentationId","unitMeasureId","base","height","type","version")
        VALUES
          ($1,'LAMINA 3 mm',$3,$4,3,1,'MATERIAL',0),
          ($2,'LAMINA 3mm',$3,$4,3,1,'MATERIAL',0)
      `, [canonicalId, duplicateId, presentationId, unitMeasureId]);
      await connection.query(`
        INSERT INTO "SupplierMaterial"
          ("id","materialId","supplierId","currentStock","convertedQuantity","maxUnitCost","minStock","isActive","sku","version")
        VALUES
          ($1,$3,$5,5,5,10,2,true,'SKU-A',0),
          ($2,$4,$5,7,7,12,3,true,'SKU-B',0)
      `, [canonicalOfferId, duplicateOfferId, canonicalId, duplicateId, supplierId]);
      await connection.query('INSERT INTO "GoodsReceiptDetail" ("materialId") VALUES ($1)', [duplicateId]);
      await connection.query('INSERT INTO "GoodsIssueDetail" ("materialId") VALUES ($1)', [duplicateId]);
      await connection.query('INSERT INTO "MovementDetail" ("materialId") VALUES ($1)', [duplicateId]);

      await connection.query(migration);

      const material = await connection.query('SELECT "id","name","version" FROM "Material"');
      expect(material.rows).toEqual([
        { id: canonicalId, name: 'LAMINA 3 mm', version: 1 }
      ]);
      const offer = await connection.query(
        'SELECT "materialId","currentStock","convertedQuantity","maxUnitCost","minStock","sku","version" FROM "SupplierMaterial"'
      );
      expect(offer.rows).toEqual([{
        materialId: canonicalId,
        currentStock: '12.000000',
        convertedQuantity: '12.000000',
        maxUnitCost: '12.000000',
        minStock: '3.000000',
        sku: 'SKU-A',
        version: 1
      }]);
      expect((await connection.query('SELECT "materialId" FROM "GoodsReceiptDetail"')).rows[0].materialId)
        .toBe(canonicalId);
      expect((await connection.query('SELECT "materialId" FROM "GoodsIssueDetail"')).rows[0].materialId)
        .toBe(canonicalId);
      expect((await connection.query('SELECT "materialId" FROM "MovementDetail"')).rows[0].materialId)
        .toBe(canonicalId);

      await connection.query(migration);
      expect((await connection.query('SELECT * FROM "Material"')).rowCount).toBe(1);
    });
  });

  it('no mezcla nombres iguales normalizados si cambia el tipo o las dimensiones', async () => {
    await withTable(async connection => {
      const presentationId = '11111111-1111-1111-1111-111111111111';
      const unitMeasureId = '22222222-2222-2222-2222-222222222222';
      await connection.query(`
        INSERT INTO "Material"
          ("id","name","presentationId","unitMeasureId","base","height","type")
        VALUES
          ('44444444-4444-4444-4444-444444444444','LAMINA 3 mm',$1,$2,3,1,'MATERIAL'),
          ('55555555-5555-5555-5555-555555555555','LAMINA 3mm',$1,$2,4,1,'MATERIAL'),
          ('66666666-6666-6666-6666-666666666666','LAMINA 3 mm',$1,$2,3,1,'CONSUMABLE')
      `, [presentationId, unitMeasureId]);

      await connection.query(migration);

      expect((await connection.query('SELECT "name","type","base","height" FROM "Material"')).rowCount)
        .toBe(3);
    });
  });
});
