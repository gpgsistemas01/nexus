BEGIN;

-- El identificador interno ya tiene DEFAULT, NOT NULL y un índice único.
-- Cambiar los nombres conserva el código de cada artículo y su secuencia.
ALTER TABLE "Material" RENAME COLUMN "sku" TO "legacyBarcode";
ALTER TABLE "Material" RENAME COLUMN "internalSku" TO "sku";

ALTER INDEX "Material_sku_key" RENAME TO "Material_legacyBarcode_key";
ALTER INDEX "Material_internalSku_key" RENAME TO "Material_sku_key";

UPDATE "Material" SET "sku" = DEFAULT WHERE "sku" ~ '^[[:space:]]*$';
ALTER TABLE "Material" ADD CONSTRAINT "Material_sku_not_blank"
    CHECK ("sku" !~ '^[[:space:]]*$');

COMMIT;
