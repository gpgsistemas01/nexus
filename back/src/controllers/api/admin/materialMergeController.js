import { persistWriteAudit } from '../../../services/audit/auditService.js';
import { mergeMaterials, previewMaterialMerge, suggestMaterialMerges } from '../../../services/warehouse/materials/materialMergeService.js';
import { successCodeMessages } from '../../../shared/constants/apiSuccessCodes.js';

export const getMaterialMergeSuggestions = async (req, res) => res.json(await suggestMaterialMerges({ sourceId: req.params.id }));

export const getMaterialMergePreview = async (req, res) => res.json(await previewMaterialMerge({
    sourceId: req.params.id,
    targetId: req.query.targetId
}));

export const confirmMaterialMerge = async (req, res) => {
    const { targetId, expectedRevision, reason } = req.body ?? {};
    const result = await mergeMaterials({
        sourceId: req.params.id,
        targetId,
        expectedRevision,
        reason,
        audit: (db, changes) => persistWriteAudit({ req, statusCode: 200, db, changes })
    });
    res.locals.writeAuditCommitted = true;
    return res.json({ code: successCodeMessages.MERGED_MATERIAL, ...result });
};
