import { createIssueDocumentChangesDto, createIssueDetailsDto, createIssueHeaderDto, createIssueSupplyDetailsDto } from './issueDTO.js';

export const createGoodsIssueItemsDto = details =>
    createIssueDetailsDto(details, {
        itemIdField: 'materialId',
        mapAdditionalFields: detail => ({
            ...(detail.supplierId && { supplierId: detail.supplierId.trim() }),
            ...(detail.rollGroup !== undefined && { rollGroup: detail.rollGroup }),
            ...(detail.presentationId && {
                presentationId: detail.presentationId.trim()
            })
        })
    });

const buildGoodsIssueDto = (body = {}) => ({
    ...createIssueHeaderDto(body),
    details: createGoodsIssueItemsDto(body.details)
});

export const createGoodsIssueDtoForRegister = (body = {}) => ({ ...buildGoodsIssueDto(body), ...(typeof body.supplyImmediately === 'boolean' && { supplyImmediately: body.supplyImmediately }) });

export const createGoodsIssueDtoForEdit = (body = {}) => ({
    ...buildGoodsIssueDto(body),
    ...createIssueDocumentChangesDto(body)
});

export const createGoodsIssueDetailsDtoForEdit = (body = {}) => ({
    details: createIssueSupplyDetailsDto(body.details, {
        mapAdditionalFields: detail => detail.rollGroup === undefined ? {} : { rollGroup: detail.rollGroup }
    })
});


export const createGoodsIssueHeaderDtoForEdit = (body = {}) => createIssueHeaderDto(body);


export const createGoodsIssueDtoForReturn = (body = {}) => ({
    ...(body.physicalReturnConfirmed === true && { physicalReturnConfirmed: true }),
    returnQuantity: body.returnQuantity,
    ...(body.sourceMovementDetailId && { sourceMovementDetailId: body.sourceMovementDetailId }),
    ...(Object.prototype.hasOwnProperty.call(body, 'observations') ? { observations: body.observations.trim() } : {})
});
