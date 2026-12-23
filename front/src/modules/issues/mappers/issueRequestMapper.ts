import { zonedDateTimeToUtcIso } from '@nexus/date-time';
import { getIssueDetailsToSupply } from '../issueDetails.js';
import type { IssueDocument, IssueValues, IssueResource, IssueWriteMode } from '../issue.js';

export const mapIssueFormToRequest = (
    values: IssueValues,
    resource: IssueResource,
    mode: IssueWriteMode,
    includeInitialProject = false,
    original?: IssueDocument,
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

    const details = (rows = values.details) =>
        rows.map((row) => ({
            ...(resource === 'wastes'
                ? { wasteId: row.itemId }
                : {
                      materialId: row.itemId,
                      ...(resource === 'materials' && { supplierId: row.supplierId }),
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
        ...(values.requesterType === 'external'
            ? { externalIssueProviderId: values.externalIssueProviderId }
            : { requesterId: values.requesterId }),
        projectNumber: values.projectNumber.trim(),
        requestDate: zonedDateTimeToUtcIso(new Date(values.requestDate)),
        observations: values.observations.trim(),
    };
    if (mode === 'header') return header;

    if (mode === 'edit' && original) {
        const savedIds = new Set(original.details.map(({ id }) => id));
        const remainingIds = new Set(values.details.map(({ id }) => id));
        return {
            ...header,
            details: details(values.details.filter(({ id }) => !savedIds.has(id))),
            removedDetailIds: original.details
                .filter(({ id }) => !remainingIds.has(id))
                .map(({ id }) => id),
            expectedUpdatedAt: original.updatedAt,
        };
    }

    return { ...header, details: details() };
};
