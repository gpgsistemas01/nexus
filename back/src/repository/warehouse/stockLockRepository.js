import { Prisma } from '../../../generated/prisma/client.ts';

// Los ajustes absolutos necesitan leer el saldo después de obtener el bloqueo de escritura.
export const lockSupplierMaterialStock = ({ tx, materialId, supplierId }) => tx.$queryRaw`
    SELECT "id" FROM "SupplierMaterial"
    WHERE "materialId" = ${materialId}::uuid AND "supplierId" = ${supplierId}::uuid
    FOR UPDATE
`;

export const lockSupplierMaterialsForIssue = ({ tx, pairs, materialIds = [], supplyImmediately }) => {
    const matches = [];
    if (pairs.length) {
        const values = pairs.map(({ materialId, supplierId }) => Prisma.sql`(${materialId}::uuid, ${supplierId}::uuid)`);
        matches.push(Prisma.sql`(stock."materialId", stock."supplierId") IN (${Prisma.join(values)})`);
    }
    if (materialIds.length) {
        const values = materialIds.map(id => Prisma.sql`${id}::uuid`);
        matches.push(Prisma.sql`stock."materialId" IN (${Prisma.join(values)})`);
    }
    if (!matches.length) return [];
    const lock = supplyImmediately ? Prisma.sql`FOR UPDATE` : Prisma.sql`FOR KEY SHARE`;
    return tx.$queryRaw`
        SELECT stock."id" FROM "SupplierMaterial" AS stock
        WHERE ${Prisma.join(matches, ' OR ')}
        ORDER BY stock."materialId", stock."supplierId"
        ${lock} OF stock
    `;
};

export const lockSupplierMaterialForRemoval = ({ tx, id }) => tx.$queryRaw`
    SELECT "id" FROM "SupplierMaterial" WHERE "id" = ${id}::uuid FOR UPDATE
`;

export const lockWasteStock = ({ tx, id }) => tx.$queryRaw`
    SELECT "id" FROM "Waste" WHERE "id" = ${id}::uuid FOR UPDATE
`;

// Serializa cambios de identidad con operaciones que dependen de ella.
export const lockMaterialIdentity = ({ tx, id, forEditing = false }) => forEditing
    ? tx.$queryRaw`SELECT id FROM "Material" WHERE id = ${id}::uuid FOR UPDATE`
    : tx.$queryRaw`SELECT id FROM "Material" WHERE id = ${id}::uuid FOR KEY SHARE`;

export const lockMaterialIdentities = ({ tx, materialIds }) => {
    if (!materialIds.length) return [];
    return tx.$queryRaw`
        SELECT "id" FROM "Material"
        WHERE "id" IN (${Prisma.join(materialIds.map(id => Prisma.sql`${id}::uuid`))})
        ORDER BY "id" FOR KEY SHARE
    `;
};
