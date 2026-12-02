import { createHash } from 'node:crypto';
import { getDb } from '../../repository/baseRepository.js';
import { AppError } from '../../errors/AppError.js';
import { isDatabaseContentionError } from '../../errors/databaseError.js';
import { UUID_V4_PATTERN, FORM_FIELD_LIMITS } from '../../shared/constants/inputValidation.js';
import { normalizeClientName } from '../../shared/utils/clientNames.js';
import { internalClientName, isInternalClientName } from '../../shared/inventory/issueHeaderRules.js';

const PAGE_SIZE = 20;
const selectClient = {
    id: true, version: true, name: true, nameKey: true, isActive: true, advisorId: true,
    advisor: { select: { fullName: true } }
};
const selectIssue = { id: true, referenceNumber: true, clientName: true, updatedAt: true };
const invalid = message => new AppError(message, 'VALIDATION_ERROR', 400);
const conflict = message => new AppError(message, 'CLIENT_MERGE_CONFLICT', 409);

const validatePair = (sourceId, targetId) => {
    if (typeof sourceId !== 'string' || typeof targetId !== 'string'
        || !UUID_V4_PATTERN.test(sourceId) || !UUID_V4_PATTERN.test(targetId)
        || sourceId.toLowerCase() === targetId.toLowerCase()) {
        throw invalid('Selecciona dos clientes distintos del mismo grupo.');
    }
    return [sourceId.toLowerCase(), targetId.toLowerCase()];
};

const publicClient = ({ id, version, name, isActive, advisor }) => ({
    id, version, name, isActive, advisorName: advisor?.fullName ?? null
});

export const listDuplicateClientGroups = async ({ page, search }) => {
    const groupPage = Number(page ?? 1);
    if (!Number.isInteger(groupPage) || groupPage < 1 || groupPage > 10000
        || (search !== undefined && (typeof search !== 'string' || search.length > FORM_FIELD_LIMITS.CLIENT_NAME))) {
        throw invalid('La búsqueda o página no es válida.');
    }
    const key = normalizeClientName(search);
    const db = getDb();
    const groups = await db.client.groupBy({
        by: ['nameKey'],
        where: key ? { nameKey: { contains: key } } : {},
        having: { nameKey: { _count: { gt: 1 } } },
        orderBy: { nameKey: 'asc' },
        skip: (groupPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE + 1
    });
    const byKey = new Map(groups.slice(0, PAGE_SIZE).map(({ nameKey }) => [nameKey, []]));
    const clients = byKey.size ? await db.client.findMany({
        where: { nameKey: { in: [...byKey.keys()] } },
        select: { ...selectClient, _count: { select: { goodsIssues: true, wasteIssues: true } } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }]
    }) : [];
    for (const client of clients) byKey.get(client.nameKey).push({
        ...publicClient(client), issues: client._count.goodsIssues + client._count.wasteIssues
    });
    return {
        groups: [...byKey.values()].filter(group => group.length > 1),
        hasMore: groups.length > PAGE_SIZE
    };
};

const useCorrectedName = (name, source) => normalizeClientName(name) === source.nameKey;

const prepareMerge = async (db, sourceId, targetId) => {
    const clients = await db.client.findMany({
        where: { id: { in: [sourceId, targetId] } }, select: selectClient
    });
    const source = clients.find(client => client.id === sourceId);
    const target = clients.find(client => client.id === targetId);
    if (!source || !target || !target.isActive || source.nameKey !== target.nameKey) {
        throw conflict('La unificación requiere dos clientes del mismo grupo y un cliente activo para conservar.');
    }
    if (source.nameKey === normalizeClientName(internalClientName) && !isInternalClientName(target.name)) {
        throw conflict('Conserva el registro GPG INTERNO para mantener sus reglas de salida.');
    }
    const [goods, wastes] = await Promise.all([
        db.goodsIssue.findMany({
            where: { clientId: sourceId }, select: { ...selectIssue, type: true }, orderBy: { id: 'asc' }
        }),
        db.wasteIssue.findMany({ where: { clientId: sourceId }, select: selectIssue, orderBy: { id: 'asc' } })
    ]);
    const revision = createHash('sha256').update(JSON.stringify([source, target, goods, wastes])).digest('hex');
    const counts = {
        materials: goods.filter(issue => issue.type === 'MATERIAL').length,
        consumables: goods.filter(issue => issue.type === 'CONSUMABLE').length,
        wastes: wastes.length
    };
    return { source, target, goods, wastes, revision, counts };
};

const toPreview = ({ source, target, goods, wastes, revision, counts }) => ({
    source: publicClient(source),
    target: publicClient(target),
    counts,
    revision,
    issues: [...goods, ...wastes].slice(0, 20).map(issue => ({
        id: issue.id,
        folio: issue.referenceNumber,
        before: issue.clientName,
        after: useCorrectedName(issue.clientName, source) ? target.name : issue.clientName
    }))
});

export const previewClientMerge = async ({ sourceId, targetId }) =>
    toPreview(await prepareMerge(getDb(), ...validatePair(sourceId, targetId)));

const moveIssues = async ({ model, issues, source, target, modifiedAt }) => {
    const corrected = issues.filter(issue => useCorrectedName(issue.clientName, source));
    const affected = await model.updateMany({
        where: { clientId: source.id },
        data: { clientId: target.id, updatedAt: modifiedAt }
    });
    if (affected.count !== issues.length) throw conflict('Las salidas cambiaron. Genera otra vista previa.');
    if (corrected.length) await model.updateMany({
        where: { id: { in: corrected.map(issue => issue.id) } },
        data: { clientName: target.name, updatedAt: modifiedAt }
    });
};

export const mergeClients = async ({ sourceId, targetId, expectedRevision, reason, audit }) => {
    const [source, target] = validatePair(sourceId, targetId);
    const explanation = typeof reason === 'string' ? reason.trim() : '';
    if (!explanation || Array.from(explanation).length > FORM_FIELD_LIMITS.OBSERVATIONS
        || typeof expectedRevision !== 'string' || !/^[a-f0-9]{64}$/.test(expectedRevision)) {
        throw invalid('Indica un motivo válido y revisa las salidas antes de confirmar.');
    }
    try {
        return await getDb().$transaction(async tx => {
            await tx.$queryRaw`SELECT id FROM "Client"
                WHERE id IN (${source}::uuid, ${target}::uuid) ORDER BY id FOR UPDATE`;
            await tx.$queryRaw`SELECT id FROM "GoodsIssue" WHERE "clientId" = ${source}::uuid ORDER BY id FOR UPDATE`;
            await tx.$queryRaw`SELECT id FROM "WasteIssue" WHERE "clientId" = ${source}::uuid ORDER BY id FOR UPDATE`;
            const plan = await prepareMerge(tx, source, target);
            if (plan.revision !== expectedRevision) throw conflict('Los datos cambiaron. Genera otra vista previa.');
            const modifiedAt = new Date([...plan.goods, ...plan.wastes].reduce(
                (latest, issue) => Math.max(latest, issue.updatedAt.getTime() + 1), Date.now()
            ));
            await moveIssues({ ...plan, model: tx.goodsIssue, issues: plan.goods, modifiedAt });
            await moveIssues({ ...plan, model: tx.wasteIssue, issues: plan.wastes, modifiedAt });
            await tx.client.delete({ where: { id: source } });
            await audit(tx, {
                reason: explanation, source: publicClient(plan.source), target: publicClient(plan.target),
                counts: plan.counts,
                folios: [...plan.goods, ...plan.wastes].map(issue => ({
                    id: issue.id, folio: issue.referenceNumber,
                    previousName: issue.clientName,
                    newName: useCorrectedName(issue.clientName, plan.source) ? plan.target.name : issue.clientName
                }))
            });
            return { moved: plan.goods.length + plan.wastes.length };
        });
    } catch (error) {
        if (isDatabaseContentionError(error) || error?.code === 'P2034') {
            throw conflict('Los datos están en uso. Genera otra vista previa.');
        }
        throw error;
    }
};
