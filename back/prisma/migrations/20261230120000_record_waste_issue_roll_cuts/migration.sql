BEGIN;

CREATE TABLE "WasteIssueRollCut" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "sourceMovementDetailId" UUID NOT NULL UNIQUE,
    "remainderEntryId" UUID UNIQUE,
    CONSTRAINT "WasteIssueRollCut_sourceMovementDetailId_fkey"
        FOREIGN KEY ("sourceMovementDetailId") REFERENCES "WasteMovementDetail"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WasteIssueRollCut_remainderEntryId_fkey"
        FOREIGN KEY ("remainderEntryId") REFERENCES "WasteStockEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "WasteIssueDetail"
    ADD COLUMN "rollGroup" INTEGER,
    ADD COLUMN "rollCutId" UUID,
    ADD CONSTRAINT "WasteIssueDetail_rollCutId_fkey"
        FOREIGN KEY ("rollCutId") REFERENCES "WasteIssueRollCut"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "WasteIssueDetail_roll_group_check"
        CHECK (("rollGroup" IS NULL AND "rollCutId" IS NULL)
            OR ("rollGroup" IS NOT NULL AND "rollGroup" BETWEEN 1 AND 99999999));

DROP INDEX "WasteIssueDetail_wasteIssueId_wasteId_key";
CREATE UNIQUE INDEX "WasteIssueDetail_whole_waste_key"
    ON "WasteIssueDetail" ("wasteIssueId", "wasteId") WHERE "rollGroup" IS NULL;
CREATE INDEX "WasteIssueDetail_wasteIssueId_wasteId_idx"
    ON "WasteIssueDetail" ("wasteIssueId", "wasteId");
CREATE INDEX "WasteIssueDetail_rollCutId_idx" ON "WasteIssueDetail" ("rollCutId");

COMMIT;
