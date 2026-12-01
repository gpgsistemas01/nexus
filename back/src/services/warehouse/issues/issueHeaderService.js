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
    const usesExternalDestination = externalIssueProviderId || updateTarget?.externalIssueProviderId;
    if (usesExternalDestination) assertIssueExternalAccess(accesses);

    let requester;
    if (externalIssueProviderId) {
        requester = await tx.issueExternalContact.findFirst({
            where: { id: requesterId, providerId: externalIssueProviderId, isActive: true, provider: { isActive: true } },
            select: { fullName: true, provider: { select: { name: true } } }
        });
        if (!requester) throw new AppError('Seleccione un contacto activo del proveedor externo.', 'VALIDATION_ERROR', 400);
    } else {
        requester = await findPersonById({ tx, id: requesterId });
        if (!requester) throw new errorTypes.RequesterNotFound();
    }

    const advisor = await findPersonById({ tx, id: advisorId, includeAccesses: true });

    if (!advisor) throw new errorTypes.AdvisorNotFound();

    const client = await findClientById({ tx, id: clientId });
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
            where: { id: updateTarget.id },
            data: {
                requesterId: externalIssueProviderId ? null : requesterId,
                externalIssueContactId: externalIssueProviderId ? requesterId : null,
                externalIssueProviderId: externalIssueProviderId ?? null,
                externalIssueProviderName: requester.provider?.name ?? null
            },
            select: { id: true }
        });
    }

    return {
        ...header,
        ...(!switchingRequester && externalIssueProviderId && { externalIssueProviderName: requester.provider.name }),
        departmentName: department.name,
        requesterName: requester.fullName,
        advisorName: advisor.fullName,
        clientName: client.name,
        department: {
            connect: { id: departmentId }
        },
        ...(!switchingRequester && (externalIssueProviderId ? {
            externalRequester: { connect: { id_providerId: { id: requesterId, providerId: externalIssueProviderId } } }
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
