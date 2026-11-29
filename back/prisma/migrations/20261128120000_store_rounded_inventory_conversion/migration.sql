BEGIN;

ALTER TABLE "SupplierMaterial"
    ADD COLUMN "convertedQuantityRounded" DECIMAL(18, 2)
    GENERATED ALWAYS AS (round("convertedQuantity", 2)) STORED NOT NULL;

ALTER TABLE "Waste"
    ADD COLUMN "convertedQuantityRounded" DECIMAL(18, 2)
    GENERATED ALWAYS AS (round("convertedQuantity", 2)) STORED NOT NULL;

COMMIT;
