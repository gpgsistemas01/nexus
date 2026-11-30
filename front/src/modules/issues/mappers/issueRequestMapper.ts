import { zonedDateTimeToUtcIso } from '@nexus/date-time';
import { getIssueDetailsToSupply } from '../issueDetails.js';
import type { IssueValues, IssueResource, IssueWriteMode } from '../issue.js';

export const mapIssueFormToRequest = (
    values: IssueValues,
    resource: IssueResource,
    mode: IssueWriteMode,
    includeInitialProject = false,
): Record<string, unknown> => {
    if (mode === 'supply')
        return {
            details: getIssueDetailsToSupply(values.details).map((row) => ({
                id: row.id,
                isSupplied: true,
                quantityToSupply: Number(row.quantityToSupply),
                expectedSuppliedQuantity: row.suppliedQuantity,
                projectConvertedQuantity: Number(row.projectConvertedQuantity),
                ...(resource === 'materials' &&
                    row.rollGroup != null && { rollGroup: row.rollGroup }),
            })),
        };

    const details = () =>
        values.details.map((row) => ({
            ...(resource === 'wastes'
                ? { wasteId: row.itemId }
                : {
                      materialId: row.itemId,
                      supplierId: row.supplierId,
                      ...(resource === 'materials' &&
                          row.rollGroup != null && { rollGroup: row.rollGroup }),
                  }),
            quantity: row.quantity,
            ...(mode === 'create' &&
                includeInitialProject &&
                row.projectConvertedQuantity !== '' && {
                    projectConvertedQuantity: Number(row.projectConvertedQuantity),
                }),
        }));

    if (mode === 'append') return { details: details() };

    const header = {
        clientId: values.clientId,
        advisorId: values.advisorId,
        departmentId: values.departmentId,
        requesterId: values.requesterId,
        projectNumber: values.projectNumber.trim(),
        requestDate: zonedDateTimeToUtcIso(new Date(values.requestDate)),
        observations: values.observations.trim(),
    };
    return mode === 'header' ? header : { ...header, details: details() };
};
