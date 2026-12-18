import { beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { createControllerTestApp } from '../../helpers/controllerTestHarness.js';

let prisma;
let controllers;
let mergeMaterials;
let app;

describe('materialMergeController database integration', () => {
    beforeAll(async () => {
        [{ prisma }, controllers, { mergeMaterials }] = await Promise.all([
            import('../../../src/lib/prisma.js'),
            import('../../../src/controllers/api/admin/materialMergeController.js'),
            import('../../../src/services/warehouse/materials/materialMergeService.js')
        ]);
        app = createControllerTestApp({
            registerRoutes: router => {
                router.get('/api/admin/catalogs/materials/:id/merge-preview', controllers.getMaterialMergePreview);
                router.post('/api/admin/catalogs/materials/:id/merge', controllers.confirmMaterialMerge);
            }
        });
    });

    it('consolida manualmente identidades compatibles, ofertas y referencias con auditoría y rollback', async () => {
        const suffix = randomUUID().replace(/-/g, '').slice(0, 8);
        const presentation = await prisma.presentation.create({ data: { name: `IT Merge ${suffix}` } });
        const unit = await prisma.unitMeasure.create({
            data: { name: `IM${suffix.slice(0, 8)}`, symbol: `u${suffix.slice(0, 4)}` }
        });
        const supplier = await prisma.supplier.create({
            data: {
                codeNumber: Number.parseInt(suffix.slice(0, 7), 16),
                code: `M${suffix}`,
                legalName: `IT Merge Supplier ${suffix}`,
                tradeName: `IT Merge ${suffix}`
            }
        });
        const person = await prisma.person.create({ data: { fullName: `IT Merge ${suffix}` } });
        const status = await prisma.status.create({ data: { name: `IT Merge ${suffix}` } });
        const source = await prisma.material.create({
            data: {
                name: `IT Merge Source ${suffix}`,
                sku: `SOURCE-${suffix}`,
                presentationId: presentation.id,
                unitMeasureId: unit.id,
                base: '2',
                height: '3'
            }
        });
        const target = await prisma.material.create({
            data: {
                name: `IT Merge Target ${suffix}`,
                sku: `TARGET-${suffix}`,
                presentationId: presentation.id,
                unitMeasureId: unit.id,
                base: '2',
                height: '3'
            }
        });
        const incompatible = await prisma.material.create({
            data: {
                name: `IT Merge Incompatible ${suffix}`,
                presentationId: presentation.id,
                unitMeasureId: unit.id,
                base: '2',
                height: '3',
                type: 'CONSUMABLE'
            }
        });
        const sourceOffer = await prisma.supplierMaterial.create({
            data: {
                supplierId: supplier.id,
                materialId: source.id,
                currentStock: '3',
                convertedQuantity: '4',
                minStock: '5',
                maxUnitCost: '10',
                isActive: false,
                sku: `SUP-S-${suffix}`
            }
        });
        await prisma.supplierMaterial.create({
            data: {
                supplierId: supplier.id,
                materialId: target.id,
                currentStock: '8',
                convertedQuantity: '6',
                minStock: '2',
                maxUnitCost: '7',
                isActive: true,
                sku: `SUP-T-${suffix}`
            }
        });
        const goodsReceipt = await prisma.goodsReceipt.create({
            data: {
                supplierId: supplier.id,
                supplierName: supplier.tradeName,
                statusId: status.id,
                receivedById: person.id,
                receivedByName: person.fullName,
                referenceNumber: `IT-MERGE-${suffix}`,
                receptionDate: new Date(),
                totalQuantity: '1',
                totalNetPurchaseAmount: '1',
                totalGrossPurchaseAmount: '1'
            }
        });
        const detail = await prisma.goodsReceiptDetail.create({
            data: {
                materialId: source.id,
                goodsReceiptId: goodsReceipt.id,
                quantity: '1',
                conversionUnitCost: '1',
                costPerUnitType: '1',
                convertedQuantity: '1',
                netPurchaseAmount: '1',
                grossPurchaseAmount: '1',
                materialName: source.name,
                materialType: 'MATERIAL'
            }
        });

        try {
            const previewRequest = (targetId = target.id) => request(app)
                .get(`/api/admin/catalogs/materials/${source.id}/merge-preview`)
                .query({ targetId });
            await previewRequest(incompatible.id).expect(409);

            const preview = await previewRequest().expect(200);
            expect(preview.body).toMatchObject({
                source: { id: source.id, name: source.name },
                target: { id: target.id, name: target.name },
                skuToRetain: target.sku,
                offers: {
                    moved: 0,
                    combined: 1,
                    combinations: [{
                        supplierName: supplier.tradeName,
                        sourceStock: '3',
                        targetStock: '8',
                        resultingStock: '11'
                    }]
                },
                references: { goodsReceiptDetails: 1 },
                affectedReferences: 1
            });

            await prisma.supplierMaterial.update({
                where: { id: sourceOffer.id },
                data: { currentStock: '4' }
            });
            await request(app)
                .post(`/api/admin/catalogs/materials/${source.id}/merge`)
                .send({
                    targetId: target.id,
                    expectedRevision: preview.body.revision,
                    reason: 'Unificación manual de artículos'
                })
                .expect(409);
            expect(await prisma.material.findUnique({ where: { id: source.id } })).not.toBeNull();

            const reviewed = await previewRequest();
            await expect(mergeMaterials({
                sourceId: source.id,
                targetId: target.id,
                expectedRevision: reviewed.body.revision,
                reason: 'Falla controlada de auditoría',
                audit: () => { throw new Error('Auditoría no disponible'); }
            })).rejects.toThrow('Auditoría no disponible');
            expect(await prisma.material.findUnique({ where: { id: source.id } })).not.toBeNull();
            expect(await prisma.goodsReceiptDetail.findUnique({ where: { id: detail.id } }))
                .toMatchObject({ materialId: source.id, materialName: source.name });

            const result = await request(app)
                .post(`/api/admin/catalogs/materials/${source.id}/merge`)
                .send({
                    targetId: target.id,
                    expectedRevision: reviewed.body.revision,
                    reason: 'Unificación manual de artículos'
                })
                .expect(200);
            expect(result.body).toEqual({
                code: 'MERGED_MATERIAL',
                movedOffers: 1,
                movedReferences: 1,
                combinedOffers: 1
            });
            expect(await prisma.material.findUnique({ where: { id: source.id } })).toBeNull();
            const mergedOffer = await prisma.supplierMaterial.findUniqueOrThrow({
                where: { supplierId_materialId: { supplierId: supplier.id, materialId: target.id } }
            });
            expect(mergedOffer.currentStock.toString()).toBe('12');
            expect(mergedOffer.convertedQuantity.toString()).toBe('10');
            expect(mergedOffer.minStock.toString()).toBe('5');
            expect(mergedOffer.maxUnitCost.toString()).toBe('10');
            expect(mergedOffer.isActive).toBe(true);
            expect(mergedOffer.sku).toBe(`SUP-T-${suffix}`);
            expect(await prisma.material.findUniqueOrThrow({ where: { id: target.id } }))
                .toMatchObject({ name: target.name, sku: target.sku });
            expect(await prisma.goodsReceiptDetail.findUnique({ where: { id: detail.id } }))
                .toMatchObject({ materialId: target.id, materialName: source.name });

            const audits = await prisma.criticalWriteAudit.findMany({ where: { entityId: source.id } });
            expect(audits).toHaveLength(1);
            expect(audits[0].changes).toMatchObject({
                reason: 'Unificación manual de artículos',
                source: { id: source.id },
                target: { id: target.id },
                offers: { combined: 1 }
            });
        } finally {
            await prisma.criticalWriteAudit.deleteMany({ where: { entityId: source.id } });
            await prisma.goodsReceiptDetail.deleteMany({ where: { goodsReceiptId: goodsReceipt.id } });
            await prisma.goodsReceipt.deleteMany({ where: { id: goodsReceipt.id } });
            await prisma.supplierMaterial.deleteMany({
                where: { materialId: { in: [source.id, target.id, incompatible.id] } }
            });
            await prisma.material.deleteMany({ where: { id: { in: [source.id, target.id, incompatible.id] } } });
            await prisma.supplier.deleteMany({ where: { id: supplier.id } });
            await prisma.person.deleteMany({ where: { id: person.id } });
            await prisma.status.deleteMany({ where: { id: status.id } });
            await prisma.presentation.deleteMany({ where: { id: presentation.id } });
            await prisma.unitMeasure.deleteMany({ where: { id: unit.id } });
        }
    });
});
