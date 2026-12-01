import { getDb } from '../../../repository/baseRepository.js';
import { findPage } from '../../../repository/paginationRepository.js';
import { updateVersionedRecord } from '../../../repository/versionRepository.js';
import { PRISMA_ERROR_CODES } from '../../../constants/prisma.js';
import { AppError } from '../../../errors/AppError.js';
import { assertIssueExternalAccess } from './issueAccessService.js';

const providerDepartment = { department: { select: { id: true, name: true, isActive: true } } };

export const listIssueExternalEntries = ({ accesses, providerId, departmentId, management, search, skip, take }) => {
    assertIssueExternalAccess(accesses);
    const db = getDb();
    const nameField = providerId ? 'fullName' : 'name';
    const where = {
        ...(!management && { isActive: true }),
        ...(providerId && { providerId, provider: { isActive: true } }),
        ...(search && { [nameField]: { contains: search, mode: 'insensitive' } })
    };
    if (!providerId && !management) {
        where.departmentId = departmentId ?? { not: null };
        where.department = { isActive: true };
    }
    return findPage({
        model: providerId ? db.issueExternalContact : db.issueExternalProvider,
        totalWhere: where,
        hasFilters: false,
        query: { where, skip, take, orderBy: [{ [nameField]: 'asc' }, { id: 'asc' }],
            ...(!providerId && management && { include: providerDepartment }) }
    });
};

export const createIssueExternalEntry = async ({ accesses, providerId, departmentId, name }) => {
    assertIssueExternalAccess(accesses);
    const db = getDb();
    if (!providerId) return saveExternalIssueProvider({ name, departmentId });

    const provider = await db.issueExternalProvider.findUnique({ where: { id: providerId, isActive: true } });
    if (!provider) throw new AppError('El proveedor externo no está disponible.', 'VALIDATION_ERROR', 400);
    return db.issueExternalContact.create({ data: { providerId, fullName: name } });
};

const saveExternalIssueProvider = async ({ id, name, departmentId, isActive, expectedVersion }) => {
    try {
        return await getDb().$transaction(async tx => {
            const department = await tx.department.findUnique({ where: { id: departmentId, isActive: true }, select: { id: true } });
            if (!department) throw new AppError('Seleccione un área activa.', 'VALIDATION_ERROR', 400);

            const model = tx.issueExternalProvider;
            const data = { name, departmentId, ...(isActive !== undefined && { isActive }) };
            if (!id) return model.create({ data, include: providerDepartment });
            return updateVersionedRecord({ model, data, expectedVersion, where: { id }, include: providerDepartment });
        });
    } catch (error) {
        if (error.code === PRISMA_ERROR_CODES.RECORD_NOT_UNIQUE) {
            throw new AppError('Ya existe un proveedor externo con ese nombre.', 'ISSUE_EXTERNAL_PROVIDER_EXISTS', 409);
        }
        if (error.code === PRISMA_ERROR_CODES.RECORD_NOT_FOUND) {
            throw new AppError('El proveedor externo no está disponible.', 'ISSUE_EXTERNAL_PROVIDER_NOT_FOUND', 404);
        }
        throw error;
    }
};

export const editExternalIssueProvider = ({ accesses, ...input }) => {
    assertIssueExternalAccess(accesses);
    return saveExternalIssueProvider(input);
};
