BEGIN;

CREATE FUNCTION public.nexus_material_stock_conversion(stock numeric, base numeric, height numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = pg_catalog
AS $$
    SELECT round(CASE WHEN base > 0 AND height > 0 THEN stock * base * height ELSE stock END, 6)
$$;

LOCK TABLE public."Material" IN SHARE MODE;
LOCK TABLE public."SupplierMaterial" IN SHARE ROW EXCLUSIVE MODE;

WITH differences AS MATERIALIZED (
    SELECT s.id, s."convertedQuantity" AS previous,
           public.nexus_material_stock_conversion(s."currentStock", m.base, m.height) AS corrected
    FROM public."SupplierMaterial" s
    JOIN public."Material" m ON m.id = s."materialId"
    WHERE s."currentStock" >= 0
), changed AS (
    UPDATE public."SupplierMaterial" s SET "convertedQuantity" = d.corrected
    FROM differences d
    WHERE s.id = d.id AND s."convertedQuantity" = d.previous AND d.previous <> d.corrected
    RETURNING s.id, d.previous, d.corrected
)
INSERT INTO public."CriticalWriteAudit" (action, resource, "entityId", method, path, "statusCode", changes)
SELECT 'UPDATE', 'warehouse/stock-conversion', id::text, 'SQL', '20261202140000', 200,
       jsonb_build_object('previousConvertedQuantity', previous, 'convertedQuantity', corrected)
FROM changed;

ALTER TABLE public."SupplierMaterial"
    ADD CONSTRAINT "SupplierMaterial_converted_balance"
    CHECK ("convertedQuantity" >= 0 AND ("currentStock" <> 0 OR "convertedQuantity" = 0));

-- Sólo las diferencias reproducibles por la fórmula anterior y cuyo valor visible es cero.
WITH incorrect AS MATERIALIZED (
    SELECT id, "convertedQuantityDifference" AS previous FROM public."GoodsIssueDetail"
    WHERE "convertedQuantityDifference" <> 0
      AND round("convertedQuantity", 2) = round("projectConvertedQuantity", 2)
      AND "convertedQuantityDifference" = round("convertedQuantity" - "projectConvertedQuantity", 6)
), changed AS (
    UPDATE public."GoodsIssueDetail" d SET "convertedQuantityDifference" = 0
    FROM incorrect i WHERE d.id = i.id AND d."convertedQuantityDifference" = i.previous
      AND round(d."convertedQuantity", 2) = round(d."projectConvertedQuantity", 2)
    RETURNING d.id, i.previous
)
INSERT INTO public."CriticalWriteAudit" (action, resource, "entityId", method, path, "statusCode", changes)
SELECT 'UPDATE', 'warehouse/issue-conversion', id::text, 'SQL', '20261202140000', 200,
       jsonb_build_object('previousDifference', previous, 'difference', 0)
FROM changed;

WITH incorrect AS MATERIALIZED (
    SELECT id, "convertedQuantityDifference" AS previous FROM public."WasteIssueDetail"
    WHERE "convertedQuantityDifference" <> 0
      AND round("convertedQuantity", 2) = round("projectConvertedQuantity", 2)
      AND "convertedQuantityDifference" = round("convertedQuantity" - "projectConvertedQuantity", 6)
), changed AS (
    UPDATE public."WasteIssueDetail" d SET "convertedQuantityDifference" = 0
    FROM incorrect i WHERE d.id = i.id AND d."convertedQuantityDifference" = i.previous
      AND round(d."convertedQuantity", 2) = round(d."projectConvertedQuantity", 2)
    RETURNING d.id, i.previous
)
INSERT INTO public."CriticalWriteAudit" (action, resource, "entityId", method, path, "statusCode", changes)
SELECT 'UPDATE', 'warehouse/waste-issue-conversion', id::text, 'SQL', '20261202140000', 200,
       jsonb_build_object('previousDifference', previous, 'difference', 0)
FROM changed;

COMMIT;
