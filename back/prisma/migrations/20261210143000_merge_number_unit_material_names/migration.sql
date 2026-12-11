-- Normalize only whitespace between numbers and the unit/word that follows.
-- Merge only rows with the same type, presentation, unit, base and height.
BEGIN;

CREATE OR REPLACE FUNCTION public.nexus_material_name_key(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
AS $$
  SELECT lower(btrim(regexp_replace(
    value,
    '([0-9])[[:space:]]+([[:alpha:]])',
    '\1\2',
    'g'
  )));
$$;

LOCK TABLE
  "Material",
  "SupplierMaterial",
  "GoodsReceiptDetail",
  "GoodsIssueDetail",
  "MovementDetail",
  "StockAdjustmentDetail",
  "GoodsReceiptDetailChange",
  "GoodsIssueReturn",
  "Waste"
IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE material_normalized_candidate (
  id UUID PRIMARY KEY,
  normalized_name TEXT NOT NULL,
  canonical_rank BIGINT NOT NULL
) ON COMMIT DROP;

INSERT INTO material_normalized_candidate (id, normalized_name, canonical_rank)
SELECT
  "id",
  public.nexus_material_name_key("name"),
  ROW_NUMBER() OVER (
    PARTITION BY
      public.nexus_material_name_key("name"),
      "presentationId",
      "unitMeasureId",
      COALESCE("base", -1::DECIMAL),
      COALESCE("height", -1::DECIMAL),
      "type"
    ORDER BY
      CASE
        WHEN "name" ~ '[0-9][[:space:]]+[[:alpha:]]' THEN 0
        ELSE 1
      END,
      "id"
  )
FROM "Material";

CREATE TEMP TABLE material_normalized_merge_map (
  duplicate_id UUID PRIMARY KEY,
  canonical_id UUID NOT NULL
) ON COMMIT DROP;

INSERT INTO material_normalized_merge_map (duplicate_id, canonical_id)
SELECT DISTINCT duplicate_candidate.id, canonical_candidate.id
FROM material_normalized_candidate AS duplicate_candidate
JOIN material_normalized_candidate AS canonical_candidate
  ON canonical_candidate.normalized_name = duplicate_candidate.normalized_name
 AND canonical_candidate.canonical_rank = 1
JOIN "Material" AS duplicate_material ON duplicate_material."id" = duplicate_candidate.id
JOIN "Material" AS canonical_material ON canonical_material."id" = canonical_candidate.id
 AND canonical_material."presentationId" = duplicate_material."presentationId"
 AND canonical_material."unitMeasureId" = duplicate_material."unitMeasureId"
 AND COALESCE(canonical_material."base", -1::DECIMAL) =
     COALESCE(duplicate_material."base", -1::DECIMAL)
 AND COALESCE(canonical_material."height", -1::DECIMAL) =
     COALESCE(duplicate_material."height", -1::DECIMAL)
 AND canonical_material."type" = duplicate_material."type"
WHERE duplicate_candidate.id <> canonical_candidate.id;

UPDATE "GoodsReceiptDetail" AS detail
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE detail."materialId" = map.duplicate_id;

UPDATE "GoodsIssueDetail" AS detail
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE detail."materialId" = map.duplicate_id;

UPDATE "MovementDetail" AS detail
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE detail."materialId" = map.duplicate_id;

UPDATE "StockAdjustmentDetail" AS detail
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE detail."materialId" = map.duplicate_id;

UPDATE "GoodsReceiptDetailChange" AS change
SET "previousMaterialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE change."previousMaterialId" = map.duplicate_id;

UPDATE "GoodsReceiptDetailChange" AS change
SET "correctedMaterialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE change."correctedMaterialId" = map.duplicate_id;

UPDATE "GoodsIssueReturn" AS detail
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE detail."materialId" = map.duplicate_id;

UPDATE "Waste" AS waste
SET "sourceMaterialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE waste."sourceMaterialId" = map.duplicate_id;

CREATE TEMP TABLE supplier_material_normalized_conflict (
  duplicate_id UUID PRIMARY KEY,
  canonical_id UUID NOT NULL
) ON COMMIT DROP;

INSERT INTO supplier_material_normalized_conflict (duplicate_id, canonical_id)
SELECT duplicate_offer."id", canonical_offer."id"
FROM "SupplierMaterial" AS duplicate_offer
JOIN material_normalized_merge_map AS map
  ON map.duplicate_id = duplicate_offer."materialId"
JOIN "SupplierMaterial" AS canonical_offer
  ON canonical_offer."materialId" = map.canonical_id
 AND canonical_offer."supplierId" = duplicate_offer."supplierId";

UPDATE "SupplierMaterial" AS canonical
SET
  "currentStock" = canonical."currentStock" + merged."currentStock",
  "convertedQuantity" = canonical."convertedQuantity" + merged."convertedQuantity",
  "maxUnitCost" = GREATEST(canonical."maxUnitCost", merged."maxUnitCost"),
  "minStock" = GREATEST(canonical."minStock", merged."minStock"),
  "isActive" = canonical."isActive" OR merged."isActive",
  "sku" = COALESCE(canonical."sku", merged."sku"),
  "version" = canonical."version" + 1
FROM (
  SELECT
    conflict.canonical_id,
    SUM(duplicate."currentStock") AS "currentStock",
    SUM(duplicate."convertedQuantity") AS "convertedQuantity",
    MAX(duplicate."maxUnitCost") AS "maxUnitCost",
    MAX(duplicate."minStock") AS "minStock",
    BOOL_OR(duplicate."isActive") AS "isActive",
    MAX(duplicate."sku") AS "sku"
  FROM supplier_material_normalized_conflict AS conflict
  JOIN "SupplierMaterial" AS duplicate
    ON duplicate."id" = conflict.duplicate_id
  GROUP BY conflict.canonical_id
) AS merged
WHERE canonical."id" = merged.canonical_id;

DELETE FROM "SupplierMaterial" AS duplicate
USING supplier_material_normalized_conflict AS conflict
WHERE duplicate."id" = conflict.duplicate_id;

UPDATE "SupplierMaterial" AS duplicate
SET "materialId" = map.canonical_id
FROM material_normalized_merge_map AS map
WHERE duplicate."materialId" = map.duplicate_id
  AND NOT EXISTS (
    SELECT 1
    FROM "SupplierMaterial" AS canonical
    WHERE canonical."materialId" = map.canonical_id
      AND canonical."supplierId" = duplicate."supplierId"
  );

UPDATE "Material" AS canonical
SET "version" = canonical."version" + 1
FROM (
  SELECT DISTINCT canonical_id
  FROM material_normalized_merge_map
) AS merged
WHERE canonical."id" = merged.canonical_id;

DELETE FROM "Material" AS duplicate
USING material_normalized_merge_map AS map
WHERE duplicate."id" = map.duplicate_id;

CREATE UNIQUE INDEX IF NOT EXISTS "Material_normalized_name_identity_key"
ON "Material" (
  public.nexus_material_name_key("name"),
  "presentationId",
  "unitMeasureId",
  COALESCE("base", -1::DECIMAL),
  COALESCE("height", -1::DECIMAL),
  "type"
);

COMMIT;
