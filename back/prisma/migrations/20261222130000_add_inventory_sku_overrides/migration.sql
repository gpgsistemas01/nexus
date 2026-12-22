CREATE TABLE "InventorySkuOverride" (
    "code" VARCHAR(32) PRIMARY KEY,
    "materialId" UUID REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "supplierMaterialId" UUID REFERENCES "SupplierMaterial"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "InventorySkuOverride_owner_check" CHECK (
        ("materialId" IS NOT NULL AND "supplierMaterialId" IS NULL AND "code" LIKE 'NX-ART-%')
        OR ("materialId" IS NULL AND "supplierMaterialId" IS NOT NULL AND "code" LIKE 'NX-INV-%')
    ),
    CONSTRAINT "InventorySkuOverride_code_check" CHECK (
        "code" ~ '^NX-(ART|INV)-[A-Z0-9]+(-[A-Z0-9]+)*$' AND substring("code" from 8) ~ '[A-Z]'
    )
);
CREATE INDEX "InventorySkuOverride_materialId_idx" ON "InventorySkuOverride"("materialId");
CREATE INDEX "InventorySkuOverride_supplierMaterialId_idx" ON "InventorySkuOverride"("supplierMaterialId");
CREATE UNIQUE INDEX "InventorySkuOverride_current_material_idx"
    ON "InventorySkuOverride"("materialId") WHERE "isCurrent" AND "materialId" IS NOT NULL;
CREATE UNIQUE INDEX "InventorySkuOverride_current_offer_idx"
    ON "InventorySkuOverride"("supplierMaterialId") WHERE "isCurrent" AND "supplierMaterialId" IS NOT NULL;
