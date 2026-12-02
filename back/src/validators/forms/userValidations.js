import { validatePassword, validateUsername, validateUUID } from "../fields/fieldsValidator.js";
import { validateRecordVersion } from '../fields/versionValidator.js';

const validateLinkedPerson = validateUUID('personId', {
    condition: value => value != null && value !== ''
});

export const userValidation = [
    validateUsername,
    validatePassword,
    validateLinkedPerson,
    validateUUID('roleId'),
    validateUUID('departmentId')
];

export const userEditValidation = [
    validateUsername,
    validateLinkedPerson,
    validateUUID('roleId'),
    validateUUID('departmentId'),
    validateRecordVersion()
];

export const userPasswordValidation = [
    validatePassword,
    validateRecordVersion()
];
