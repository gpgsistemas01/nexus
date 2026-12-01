// Conserva los datos previos de las partidas legadas al cambiar la identidad del artículo.
export const preserveMaterialSpecifications = ({ tx, materialId, type, specification }) => {
    const snapshot = JSON.stringify(specification);
    return tx.$executeRaw`
        WITH receipt_details AS (
            UPDATE "GoodsReceiptDetail"
            SET "materialType" = ${type}::"MaterialType", "materialSpecification" = ${snapshot}::jsonb
            WHERE "materialId" = ${materialId}::uuid AND "materialType" IS NULL
        ), issue_details AS (
            UPDATE "GoodsIssueDetail"
            SET "materialType" = ${type}::"MaterialType", "materialSpecification" = ${snapshot}::jsonb
            WHERE "materialId" = ${materialId}::uuid AND "materialType" IS NULL
        )
        UPDATE "MovementDetail"
        SET "materialType" = ${type}::"MaterialType", "materialSpecification" = ${snapshot}::jsonb
        WHERE "materialId" = ${materialId}::uuid AND "materialType" IS NULL
    `;
};
