BEGIN;

ALTER TABLE "StockAdjustmentDetail" ADD COLUMN "materialType" "MaterialType";

WITH original_type AS (
    SELECT DISTINCT ON ("stockAdjustmentDetailId") "stockAdjustmentDetailId", "materialType"
    FROM "MovementDetail"
    WHERE "stockAdjustmentDetailId" IS NOT NULL AND "materialType" IS NOT NULL
    ORDER BY "stockAdjustmentDetailId", "createdAt", id
), classified AS (
    SELECT detail.id, COALESCE(original_type."materialType", material.type) AS type
    FROM "StockAdjustmentDetail" AS detail
    JOIN "Material" AS material ON material.id = detail."materialId"
    LEFT JOIN original_type ON original_type."stockAdjustmentDetailId" = detail.id
)
UPDATE "StockAdjustmentDetail" AS detail
SET "materialType" = classified.type
FROM classified
WHERE detail.id = classified.id;

ALTER TABLE "StockAdjustmentDetail" ALTER COLUMN "materialType" SET NOT NULL;

COMMIT;
