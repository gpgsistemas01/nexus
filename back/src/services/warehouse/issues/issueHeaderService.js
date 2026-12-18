import { findPersonById } from '../../admin/person/personService.js';
import { isValidInternalClientAdvisor } from '../../admin/person/personRules.js';
import { findDepartmentById } from '../../admin/departmentService.js';
import { findClientById } from '../../sales/clientService.js';
import { internalClientName, projectNumberByDepartment } from '../../../shared/inventory/issueHeaderRules.js';
import { AppError } from '../../../errors/AppError.js';
import { assertIssueExternalAccess } from './issueAccessService.js';
import { normalizeText } from '../../../utils/formattersUtils.js';

const isInternalClient = client => (
    normalizeText(client?.name || '') === normalizeText(internalClientName)
);

const isValidProjectNumber = ({ client, department, projectNumber = '' }) => {

    if (!isInternalClient(client)) return true;

    const expectedProjectNumber = projectNumberByDepartment.get(department?.name || '');

    return Boolean(expectedProjectNumber) && expectedProjectNumber === projectNumber;
};

export const EXTERNAL_ISSUE_DESTINATION_SELECT = {
    externalIssueProviderId: true,
    externalIssueContactId: true,
    externalIssueProviderName: true,
    requesterName: true
};

export const resolveIssueHeaderData = async ({
    tx,
    requesterId,
    advisorId,
    departmentId,
    clientId,
    issueData,
    errorTypes,
    accesses,
    updateTarget,
    statusName = null
}) => {

    const { externalIssueProviderId, ...header } = issueData;
    const previous = updateTarget?.record;
    const usesExternalDestination = externalIssueProviderId || previous?.externalIssueProviderId;
    if (usesExternalDestination) assertIssueExternalAccess(accesses);

    let requesterName;
    let externalProviderName;
    let externalContactId = null;
    if (externalIssueProviderId) {
        const keepsDestination = previous?.externalIssueProviderId === externalIssueProviderId.toLowerCase()
            && previous.departmentId === departmentId.toLowerCase();
        if (keepsDestination) {
            requesterName = previous.requesterName;
            externalProviderName = previous.externalIssueProviderName;
            externalContactId = previous.externalIssueContactId;
        } else {
            const [provider] = await tx.$queryRaw`
                SELECT name FROM "IssueExternalProvider"
                WHERE id = ${externalIssueProviderId}::uuid AND "departmentId" = ${departmentId}::uuid AND "isActive"
                FOR SHARE
            `;
            if (!provider) throw new AppError('Seleccione un proveedor externo activo del área de la salida.', 'VALIDATION_ERROR', 400);
            externalProviderName = provider.name;
            requesterName = provider.name;
        }
    } else {
        const requester = await findPersonById({ tx, id: requesterId });
        if (!requester) throw new errorTypes.RequesterNotFound();
        requesterName = requester.fullName;
    }

    const advisor = await findPersonById({ tx, id: advisorId, includeAccesses: true });

    if (!advisor) throw new errorTypes.AdvisorNotFound();

    const client = await findClientById({
        tx, id: clientId, onlyActive: previous?.clientId !== clientId.toLowerCase()
    });
    const department = await findDepartmentById({ tx, id: departmentId });

    if (!isValidInternalClientAdvisor({ client, advisor })) throw new errorTypes.ClientAdvisorConflict();

    if (!isValidProjectNumber({ client, department, projectNumber: issueData.projectNumber })) {
        throw new errorTypes.ProjectNumberConflict({
            projectNumber: issueData.projectNumber,
            departmentName: department?.name
        });
    }

    const switchingRequester = updateTarget && usesExternalDestination;
    if (switchingRequester) {
        // Ambas referencias cambian en la misma sentencia para respetar la restricción.
        await tx[updateTarget.model].update({
            where: { id: previous.id },
            data: {
                requesterId: externalIssueProviderId ? null : requesterId,
                externalIssueContactId: externalContactId,
                externalIssueProviderId: externalIssueProviderId ?? null,
                externalIssueProviderName: externalProviderName ?? null
            },
            select: { id: true }
        });
    }

    return {
        ...header,
        ...(!switchingRequester && externalIssueProviderId && { externalIssueProviderName: externalProviderName }),
        departmentName: department.name,
        requesterName,
        advisorName: advisor.fullName,
        clientName: client.name,
        department: {
            connect: { id: departmentId }
        },
        ...(!switchingRequester && (externalIssueProviderId ? {
            externalProvider: { connect: { id: externalIssueProviderId } }
        } : {
            requester: { connect: { id: requesterId } }
        })),
        advisor: {
            connect: { id: advisorId }
        },
        client: {
            connect: { id: clientId }
        },
        ...(statusName && { status: { connect: { name: statusName } } })
    };
};
