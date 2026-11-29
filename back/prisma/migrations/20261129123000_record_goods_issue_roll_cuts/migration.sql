CREATE TABLE "GoodsIssueRollCut" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "sourceMovementDetailId" UUID NOT NULL,
    "remainderMovementDetailId" UUID,
    CONSTRAINT "GoodsIssueRollCut_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GoodsIssueRollCut_sourceMovementDetailId_key" UNIQUE ("sourceMovementDetailId"),
    CONSTRAINT "GoodsIssueRollCut_remainderMovementDetailId_key" UNIQUE ("remainderMovementDetailId"),
    CONSTRAINT "GoodsIssueRollCut_source_fkey" FOREIGN KEY ("sourceMovementDetailId") REFERENCES "MovementDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsIssueRollCut_remainder_fkey" FOREIGN KEY ("remainderMovementDetailId") REFERENCES "MovementDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GoodsIssueRollCut_distinct_movements" CHECK ("sourceMovementDetailId" IS DISTINCT FROM "remainderMovementDetailId")
);

ALTER TABLE "GoodsIssueDetail"
    ADD COLUMN "rollGroup" INTEGER,
    ADD COLUMN "rollCutId" UUID,
    ADD CONSTRAINT "GoodsIssueDetail_rollCutId_fkey" FOREIGN KEY ("rollCutId") REFERENCES "GoodsIssueRollCut"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "GoodsIssueDetail_rollGroup_check" CHECK (("rollGroup" IS NULL OR "rollGroup" > 0) AND ("rollCutId" IS NULL OR "rollGroup" IS NOT NULL));

CREATE INDEX "GoodsIssueDetail_rollCutId_idx" ON "GoodsIssueDetail"("rollCutId");
