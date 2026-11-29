import { createIssueDetailsDto, createIssueHeaderDto, createIssueSupplyDetailsDto } from './issueDTO.js';

const buildGoodsIssueDto = (body = {}) => ({
    ...createIssueHeaderDto(body),
    details: createIssueDetailsDto(body.details, {
        itemIdField: 'materialId',
        mapAdditionalFields: detail => ({
            supplierId: detail.supplierId.trim(),
            ...(detail.rollGroup !== undefined && { rollGroup: detail.rollGroup }),
            ...(detail.presentationId && {
                presentationId: detail.presentationId.trim()
            })
        })
    })
});

export const createGoodsIssueDtoForRegister = (body = {}) => ({ ...buildGoodsIssueDto(body), ...(body.supplyImmediately === true && { supplyImmediately: true }) });

export const createGoodsIssueDtoForEdit = (body = {}) => buildGoodsIssueDto(body);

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
