BEGIN;

ALTER TABLE "IssueExternalProvider"
    ADD COLUMN "departmentId" UUID REFERENCES "Department"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "IssueExternalProvider_departmentId_idx" ON "IssueExternalProvider" ("departmentId");

CREATE INDEX "GoodsIssue_externalIssueProviderId_idx" ON "GoodsIssue" ("externalIssueProviderId");
CREATE INDEX "WasteIssue_externalIssueProviderId_idx" ON "WasteIssue" ("externalIssueProviderId");

WITH usage AS (
    SELECT "externalIssueProviderId", "departmentId" FROM "GoodsIssue" WHERE "externalIssueProviderId" IS NOT NULL
    UNION ALL
    SELECT "externalIssueProviderId", "departmentId" FROM "WasteIssue" WHERE "externalIssueProviderId" IS NOT NULL
), assigned AS (
    SELECT "externalIssueProviderId", (array_agg(DISTINCT "departmentId"))[1] AS "departmentId"
    FROM usage
    GROUP BY "externalIssueProviderId"
    HAVING count(DISTINCT "departmentId") = 1
)
UPDATE "IssueExternalProvider" AS provider
SET "departmentId" = assigned."departmentId"
FROM assigned
WHERE provider.id = assigned."externalIssueProviderId";

CREATE TRIGGER "IssueExternalProvider_increment_version" BEFORE UPDATE ON "IssueExternalProvider"
FOR EACH ROW EXECUTE FUNCTION nexus_increment_record_version();

ALTER TABLE "GoodsIssue"
    ADD CONSTRAINT "GoodsIssue_externalIssueProviderId_fkey"
        FOREIGN KEY ("externalIssueProviderId") REFERENCES "IssueExternalProvider"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    DROP CONSTRAINT "GoodsIssue_requester_kind",
    ADD CONSTRAINT "GoodsIssue_requester_kind" CHECK (
        ("requesterId" IS NOT NULL AND "externalIssueContactId" IS NULL AND "externalIssueProviderId" IS NULL AND "externalIssueProviderName" IS NULL)
        OR ("requesterId" IS NULL AND "externalIssueProviderId" IS NOT NULL AND "externalIssueProviderName" IS NOT NULL)
    );

ALTER TABLE "WasteIssue"
    ADD CONSTRAINT "WasteIssue_externalIssueProviderId_fkey"
        FOREIGN KEY ("externalIssueProviderId") REFERENCES "IssueExternalProvider"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    DROP CONSTRAINT "WasteIssue_requester_kind",
    ADD CONSTRAINT "WasteIssue_requester_kind" CHECK (
        ("requesterId" IS NOT NULL AND "externalIssueContactId" IS NULL AND "externalIssueProviderId" IS NULL AND "externalIssueProviderName" IS NULL)
        OR ("requesterId" IS NULL AND "externalIssueProviderId" IS NOT NULL AND "externalIssueProviderName" IS NOT NULL)
    );

COMMIT;
