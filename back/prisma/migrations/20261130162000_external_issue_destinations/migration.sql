CREATE TABLE "IssueExternalProvider" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" VARCHAR(120) NOT NULL UNIQUE,
    "isActive" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE "IssueExternalContact" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "providerId" UUID NOT NULL REFERENCES "IssueExternalProvider"("id") ON DELETE RESTRICT,
    "fullName" VARCHAR(255) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    UNIQUE ("id", "providerId"),
    UNIQUE ("providerId", "fullName")
);

ALTER TABLE "GoodsIssue"
    ALTER COLUMN "requesterId" DROP NOT NULL,
    ADD COLUMN "externalIssueContactId" UUID,
    ADD COLUMN "externalIssueProviderId" UUID,
    ADD COLUMN "externalIssueProviderName" VARCHAR(120),
    ADD CONSTRAINT "GoodsIssue_externalRequester_fkey"
        FOREIGN KEY ("externalIssueContactId", "externalIssueProviderId")
        REFERENCES "IssueExternalContact"("id", "providerId") ON DELETE RESTRICT,
    ADD CONSTRAINT "GoodsIssue_requester_kind" CHECK (
        ("requesterId" IS NOT NULL AND "externalIssueContactId" IS NULL AND "externalIssueProviderId" IS NULL AND "externalIssueProviderName" IS NULL)
        OR ("requesterId" IS NULL AND "externalIssueContactId" IS NOT NULL AND "externalIssueProviderId" IS NOT NULL AND "externalIssueProviderName" IS NOT NULL)
    );

CREATE INDEX "GoodsIssue_externalIssueContactId_externalIssueProviderId_idx"
    ON "GoodsIssue" ("externalIssueContactId", "externalIssueProviderId");

ALTER TABLE "WasteIssue"
    ALTER COLUMN "requesterId" DROP NOT NULL,
    ADD COLUMN "externalIssueContactId" UUID,
    ADD COLUMN "externalIssueProviderId" UUID,
    ADD COLUMN "externalIssueProviderName" VARCHAR(120),
    ADD CONSTRAINT "WasteIssue_externalRequester_fkey"
        FOREIGN KEY ("externalIssueContactId", "externalIssueProviderId")
        REFERENCES "IssueExternalContact"("id", "providerId") ON DELETE RESTRICT,
    ADD CONSTRAINT "WasteIssue_requester_kind" CHECK (
        ("requesterId" IS NOT NULL AND "externalIssueContactId" IS NULL AND "externalIssueProviderId" IS NULL AND "externalIssueProviderName" IS NULL)
        OR ("requesterId" IS NULL AND "externalIssueContactId" IS NOT NULL AND "externalIssueProviderId" IS NOT NULL AND "externalIssueProviderName" IS NOT NULL)
    );

CREATE INDEX "WasteIssue_externalIssueContactId_externalIssueProviderId_idx"
    ON "WasteIssue" ("externalIssueContactId", "externalIssueProviderId");
