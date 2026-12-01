ALTER TABLE "GoodsReceiptDetail"
    ADD COLUMN "convertedQuantityRounded" DECIMAL(18, 2)
        GENERATED ALWAYS AS (round("convertedQuantity", 2)) STORED NOT NULL,
    ADD COLUMN "costTotalByArea" BOOLEAN NOT NULL DEFAULT false,
    ADD CONSTRAINT "GoodsReceiptDetail_costTotalByArea_requires_total"
        CHECK (NOT "costTotalByArea" OR "costIsTotal");

ALTER TABLE "GoodsIssueDetail"
    ADD COLUMN "convertedQuantityRounded" DECIMAL(18, 2)
        GENERATED ALWAYS AS (round("convertedQuantity", 2)) STORED NOT NULL;

ALTER TABLE "WasteIssueDetail"
    ADD COLUMN "convertedQuantityRounded" DECIMAL(18, 2)
        GENERATED ALWAYS AS (round("convertedQuantity", 2)) STORED NOT NULL;
