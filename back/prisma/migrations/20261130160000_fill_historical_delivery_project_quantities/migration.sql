UPDATE "GoodsIssueDetail" AS detail
SET "projectConvertedQuantity" = detail."convertedQuantity",
    "convertedQuantityDifference" = 0
FROM "GoodsIssue" AS issue
WHERE issue.id = detail."goodsIssueId"
  AND issue."historicalDeliveryBatchId" IS NOT NULL
  AND detail."isSupplied"
  AND detail."projectConvertedQuantity" IS NULL;

UPDATE "WasteIssueDetail" AS detail
SET "projectConvertedQuantity" = detail."convertedQuantity",
    "convertedQuantityDifference" = 0
FROM "WasteIssue" AS issue
WHERE issue.id = detail."wasteIssueId"
  AND issue."historicalDeliveryBatchId" IS NOT NULL
  AND detail."isSupplied"
  AND detail."projectConvertedQuantity" IS NULL;
