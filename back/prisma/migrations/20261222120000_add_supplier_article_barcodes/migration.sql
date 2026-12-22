CREATE TABLE "SupplierArticleBarcode" (
    "supplierId" UUID NOT NULL,
    "code" VARCHAR(200) NOT NULL,
    "materialId" UUID NOT NULL,
    CONSTRAINT "SupplierArticleBarcode_pkey" PRIMARY KEY ("supplierId", "code"),
    CONSTRAINT "SupplierArticleBarcode_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SupplierArticleBarcode_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "SupplierArticleBarcode_materialId_supplierId_idx" ON "SupplierArticleBarcode"("materialId", "supplierId");
