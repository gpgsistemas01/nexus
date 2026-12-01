import { getDb } from '../../../repository/baseRepository.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { AppError } from '../../../errors/AppError.js';
import { assertIssueExternalAccess } from './issueAccessService.js';

export const listIssueExternalEntries = ({ accesses, providerId, search, skip, take }) => {
    assertIssueExternalAccess(accesses);
    const db = getDb();
    const nameField = providerId ? 'fullName' : 'name';
    const where = {
        isActive: true,
        ...(providerId && { providerId, provider: { isActive: true } }),
        ...(search && { [nameField]: { contains: search, mode: 'insensitive' } })
    };
    return findPage({
        model: providerId ? db.issueExternalContact : db.issueExternalProvider,
        totalWhere: where,
        hasFilters: false,
        query: { where, skip, take, orderBy: [{ [nameField]: 'asc' }, { id: 'asc' }] }
    });
};

export const createIssueExternalEntry = async ({ accesses, providerId, name }) => {
    assertIssueExternalAccess(accesses);
    const db = getDb();
    if (!providerId) return db.issueExternalProvider.create({ data: { name } });

    const provider = await db.issueExternalProvider.findUnique({ where: { id: providerId, isActive: true } });
    if (!provider) throw new AppError('El proveedor externo no está disponible.', 'VALIDATION_ERROR', 400);
    return db.issueExternalContact.create({ data: { providerId, fullName: name } });
};
