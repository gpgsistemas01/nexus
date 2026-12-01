import { body } from 'express-validator';
import { errorMap } from '../../messages/codeMessages.js';
import { FORM_FIELD_LIMITS, UUID_V4_PATTERN } from '../../shared/constants/inputValidation.js';
import { validateDate, validateProjectNumber, validateTextOptional, validateUUID } from '../fields/fieldsValidator.js';

export const issueHeaderValidation = [
    validateUUID('advisorId'),
    validateUUID('clientId'),
    validateUUID('departmentId'),
    validateUUID('requesterId', { condition: (_, { req }) => req.body.externalIssueProviderId === undefined }),
    body('externalIssueProviderId').optional()
        .custom((_, { req }) => req.body.requesterId === undefined)
        .withMessage('Indique un solo solicitante, ya sea una persona o un proveedor externo.').bail()
        .custom(value => typeof value === 'string' && UUID_V4_PATTERN.test(value))
        .withMessage('Seleccione un proveedor externo válido.'),
    validateProjectNumber('projectNumber'),
    validateDate('requestDate'),
    validateTextOptional({ fieldName: 'observations', maxLength: FORM_FIELD_LIMITS.OBSERVATIONS })
];

export const issueImmediateSupplyValidation = body('supplyImmediately').optional().custom(value => typeof value === 'boolean').withMessage(errorMap.isSupplied.INVALID_BOOLEAN);

export const issueDocumentChangesValidation = [
    body('removedDetailIds').optional().custom(ids =>
        Array.isArray(ids)
        && ids.every(id => typeof id === 'string' && UUID_V4_PATTERN.test(id))
        && new Set(ids.map(id => id.toLowerCase())).size === ids.length
    ).withMessage('Indique identificadores únicos de las partidas que desea quitar.'),
    body('expectedUpdatedAt').if((_, { req }) => req.body.removedDetailIds !== undefined)
        .isISO8601({ strict: true, strictSeparator: true })
        .withMessage('Vuelva a consultar la salida y abra la edición nuevamente.')
];
