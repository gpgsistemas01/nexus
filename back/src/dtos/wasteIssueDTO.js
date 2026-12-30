import { createIssueDocumentChangesDto, createIssueDetailsDto, createIssueHeaderDto, createIssueSupplyDetailsDto } from './issueDTO.js';

const mapRollGroup = ({ rollGroup }) => rollGroup === undefined ? {} : { rollGroup };

export const createWasteIssueItemsDto = details => createIssueDetailsDto(details, {
    itemIdField: 'wasteId',
    mapAdditionalFields: mapRollGroup
});

const buildWasteIssueDto = (body = {}) => ({
    ...createIssueHeaderDto(body),
    details: createWasteIssueItemsDto(body.details)
});

export const createWasteIssueDtoForRegister = (body = {}) => ({ ...buildWasteIssueDto(body), ...(typeof body.supplyImmediately === 'boolean' && { supplyImmediately: body.supplyImmediately }) });

export const createWasteIssueDtoForEdit = (body = {}) => ({
    ...buildWasteIssueDto(body),
    ...createIssueDocumentChangesDto(body)
});

export const createWasteIssueHeaderDtoForEdit = (body = {}) => createIssueHeaderDto(body);

export const createWasteIssueDetailsDtoForEdit = (body = {}) => ({
    details: createIssueSupplyDetailsDto(body.details, { mapAdditionalFields: mapRollGroup })
});

export const createWasteIssueDtoForReturn = (body = {}) => ({
    ...(body.physicalReturnConfirmed === true && { physicalReturnConfirmed: true }),
    returnQuantity: body.returnQuantity,
    ...(body.sourceMovementDetailId && { sourceMovementDetailId: body.sourceMovementDetailId }),
    ...(Object.prototype.hasOwnProperty.call(body, 'observations') && {
        observations: body.observations.trim()
    })
});
