import { handleServiceError, resolveServiceError } from '../serviceErrorHandler.js';
import { PRISMA_ERROR_CODES } from '../../constants/prisma.js';
import { updateVersionedRecord } from '../../repository/versionRepository.js';
import { findPage } from "../../repository/paginationRepository.js";
import { ClientCreateDatabaseError, ClientFindDatabaseError, ClientNameConflict, ClientNotFound } from "../../errors/sales/clientError.js";
import { getDb } from "../../repository/baseRepository.js";
import { createServiceLogger, logServiceError } from "../../utils/logger.js";
import { normalizeClientName } from '../../shared/utils/clientNames.js';

const serviceLogger = createServiceLogger('sales.clientService');

const CLIENT_SELECT = {
    id: true,
    version: true,
    name: true,
    isActive: true
};
const CLIENT_WRITE_SELECT = { ...CLIENT_SELECT, advisorId: true };
const resolveClientNameConflict = error => error.code === PRISMA_ERROR_CODES.RECORD_NOT_UNIQUE
    ? new ClientNameConflict()
    : error;

export const findAllClients = async ({
    cursor,
    advisorId,
    includeCounts = true,
    onlyActive = false,
    skip = 0,
    take = 10,
    search = '',
    orderBy = 'name',
    orderDir = 'asc'
}) => {

    const nameKey = normalizeClientName(search);
    const where = {
        ...(advisorId && { advisorId: advisorId }),
        ...(onlyActive && { isActive: true }),
        ...(nameKey && { nameKey: { contains: nameKey } })
    };

    return findPage({
        model: getDb().client,
        includeCounts,
        hasFilters: Boolean(advisorId || onlyActive || nameKey),
        query: {
            ...(take > 0 && { skip, take }),
            ...(cursor && { cursor }),
            where,
            orderBy: [{ [orderBy]: orderDir }, { id: 'asc' }],
            select: CLIENT_SELECT
        }
    });
}

export const findClientById = async ({ tx = null, id, onlyActive = false }) => {

    const db = getDb(tx);
    const client = await db.client.findFirst({
        where: { id, ...(onlyActive && { isActive: true }) },
        select: CLIENT_SELECT
    });

    if (!client) throw new ClientNotFound();

    return client || null;
}

export const createClient = async ({ 
    tx = null, 
    clientDto 
}) => {

    const db = getDb(tx);

    try {

        const createdClient = await db.client.create({
            data: { ...clientDto },
            select: CLIENT_WRITE_SELECT
        });

        return createdClient;

    } catch (err) {
        handleServiceError({
            logger: serviceLogger,
            error: resolveClientNameConflict(err),
            operation: 'sales.clientService',
            fallbackError: new ClientCreateDatabaseError()
        });
    }
};

export const updateClient = async ({ 
    tx = null, 
    id, 
    clientDto 
}) => {

    const db = getDb(tx);

    try {

        const { expectedVersion, ...data } = clientDto;
        return await updateVersionedRecord({
            model: db.client, where: { id }, expectedVersion, data, select: CLIENT_WRITE_SELECT
        });

    } catch (err) {
        logServiceError(serviceLogger, err, { operation: 'sales.clientService' });

        const fallbackError = err.code === PRISMA_ERROR_CODES.RECORD_NOT_FOUND
            ? new ClientNotFound()
            : new ClientFindDatabaseError();
        throw resolveServiceError(resolveClientNameConflict(err), fallbackError);
    }
}
