CREATE TABLE "GoodsIssueRollCutWaste" (
    "rollCutId" UUID PRIMARY KEY,
    "wasteStockEntryId" UUID NOT NULL UNIQUE,
    CONSTRAINT "GoodsIssueRollCutWaste_rollCutId_fkey"
        FOREIGN KEY ("rollCutId") REFERENCES "GoodsIssueRollCut"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsIssueRollCutWaste_wasteStockEntryId_fkey"
        FOREIGN KEY ("wasteStockEntryId") REFERENCES "WasteStockEntry"(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
