ALTER TABLE "GoodsIssueDetail"
    ALTER COLUMN "supplierId" DROP NOT NULL,
    ADD CONSTRAINT "GoodsIssueDetail_general_consumable_check"
        CHECK ("supplierId" IS NOT NULL OR "materialType" IS NOT DISTINCT FROM 'CONSUMABLE'::"MaterialType");

ALTER TABLE "GoodsIssueReturn"
    ALTER COLUMN "supplierId" DROP NOT NULL,
    ADD COLUMN "movementId" UUID,
    ADD CONSTRAINT "GoodsIssueReturn_movementId_fkey"
        FOREIGN KEY ("movementId") REFERENCES "InventoryMovement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "GoodsIssueReturn_movementId_key" ON "GoodsIssueReturn"("movementId");
