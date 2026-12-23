import { MATERIAL_TYPES } from '../constants/inventory.js';
import {
    DECIMAL_INPUT_FORMAT,
    FORM_FIELD_LIMITS,
    MIN_STOCK_INPUT_FORMAT,
    MONEY_INPUT_FORMAT,
    PERSON_NAME_PATTERN,
    PROJECT_NUMBER_PATTERN
} from '../constants/inputValidation.js';
import { isEmptyOrNull } from "./baseValidations.js";
import { isRollPresentation } from '../inventory/wasteMeasurements.js';
import {
    validateUUID,
    validateBoolean,
    validateWasteWeightCapture,
    validateName,
    validatePassword,
    validateNumber,
    validateUsername,
    validateTextOptional,
    validateGoodsReceiptDetailsArray,
    validateDate,
    validateText,
    validateNumberOptional,
    validateGoodsIssueDetailsArray,
    validatePairedOptionalNumber,
    validatePositiveNumber,
    validatePersonAccessesArray,
    validateWasteIssueDetailsArray,
    validateInvoice
} from "./fieldValidations.js";

const inventoryStateValidation = {
    minStock: (value) => validateNumberOptional(value, 'El stock mínimo', { format: MIN_STOCK_INPUT_FORMAT }),
    isActive: (value) => validateBoolean(value, 'El estado del inventario')
};

const createInventoryStockValidation = ({ validateStock, stockFieldName }) => ({
    newStock: value => validateStock(value, stockFieldName),
    reasonId: value => validateUUID(value, 'La razón de ajuste'),
    observations: value => validateTextOptional(value, FORM_FIELD_LIMITS.OBSERVATIONS, 'Las observaciones')
});

export const supplierValidation = {
    legalName: (value) => validateText({
        name: value,
        length: FORM_FIELD_LIMITS.SUPPLIER_LEGAL_NAME,
        fieldName: 'La razón social'
    }),
    tradeName: (value) => validateText({
        name: value,
        length: FORM_FIELD_LIMITS.SUPPLIER_TRADE_NAME,
        fieldName: 'El nombre comercial'
    }),
    isActive: value => validateBoolean(value, 'El estado del proveedor')
}

export const materialEditValidation = {
    name: (value) => validateName(value, FORM_FIELD_LIMITS.MATERIAL_NAME),
    supplierId: (value) => validateUUID(value, 'El proveedor'),
    ...inventoryStateValidation,
    maxUnitCost: (value) => validatePositiveNumber(value, 'El costo máximo', { format: MONEY_INPUT_FORMAT }),
}

export const materialValidation = {
    ...materialEditValidation,
    maxUnitCost: value => validateNumber(value, 'El costo máximo', { format: MONEY_INPUT_FORMAT }),
    presentationId: (value) => validateUUID(value, 'La presentación'),
    unitMeasureId: (value) => validateUUID(value, 'La unidad'),
    base: (_, { base, height }) => validatePairedOptionalNumber({
        value: base,
        pairedValue: height,
        fieldName: 'La base',
        allowZero: false
    }),
    height: (_, { base, height }) => validatePairedOptionalNumber({
        value: height,
        pairedValue: base,
        fieldName: 'La altura',
        allowZero: false
    }),
}

export const materialCatalogValidation = {
    name: materialValidation.name,
    type: value => Object.values(MATERIAL_TYPES).includes(value) ? null : 'Seleccione Material o Consumible.',
    presentationId: materialValidation.presentationId,
    unitMeasureId: materialValidation.unitMeasureId,
    base: materialValidation.base,
    height: materialValidation.height
};

export const materialCatalogEditValidation = {
    name: materialCatalogValidation.name
};

export const materialStockValidation = {
    supplierId: materialEditValidation.supplierId,
    ...createInventoryStockValidation({
        validateStock: validateNumber,
        stockFieldName: 'El nuevo stock'
    })
};

export const materialCreateValidation = {
    ...materialValidation,
    newStock: materialStockValidation.newStock,
    observations: materialStockValidation.observations
}

export const materialOfferCreateValidation = {
    materialId: value => validateUUID(value, 'El artículo'),
    supplierId: materialValidation.supplierId,
    maxUnitCost: materialValidation.maxUnitCost,
    minStock: materialValidation.minStock,
    isActive: materialValidation.isActive,
    newStock: materialStockValidation.newStock,
    observations: materialStockValidation.observations
};

export const goodsReceiptMaterialCreateValidation = {
    name: materialValidation.name,
    supplierId: materialValidation.supplierId,
    presentationId: materialValidation.presentationId,
    unitMeasureId: materialValidation.unitMeasureId,
    base: materialValidation.base,
    height: materialValidation.height
};

const wasteSecondaryDataValidation = {
    ...inventoryStateValidation,
    maxUnitCost: value => validateNumber(value, 'El costo máximo de la merma', { format: MONEY_INPUT_FORMAT })
};

export const wasteEditValidation = {
    ...wasteSecondaryDataValidation,
    maxUnitCost: value => validatePositiveNumber(value, 'El costo máximo de la merma', { format: MONEY_INPUT_FORMAT })
};

export const wasteStockAdjustmentValidation = createInventoryStockValidation({
    validateStock: validateNumber,
    stockFieldName: 'El nuevo stock de merma'
});

export const wasteStockAdditionValidation = {
    quantity: value => validatePositiveNumber(value, 'La cantidad a agregar'),
    observations: value => validateTextOptional(value, FORM_FIELD_LIMITS.OBSERVATIONS, 'Las observaciones')
};

export const wasteValidation = {
    referenceRollTotalWeightKg: (value, data) => isRollPresentation(data.presentationName)
        ? isEmptyOrNull(value, 'El peso del rollo completo con cono') || validateWasteWeightCapture(value, data, 'referenceRollTotalWeightKg', {
            totalFieldName: 'referenceRollTotalWeightKg',
            requiredCode: 'REFERENCE_ROLL_TOTAL_WEIGHT_REQUIRED',
            notGreaterCode: 'REFERENCE_ROLL_TOTAL_WEIGHT_NOT_GREATER'
        })
        : null,
    coneWeightKg: (value, data) => validateWasteWeightCapture(value, data, 'coneWeightKg'),
    totalWeightKg: (value, data) => validateWasteWeightCapture(value, data, 'totalWeightKg'),
    materialId: (value) => validateUUID(value, 'El material'),
    supplierId: (value) => validateUUID(value, 'El proveedor'),
    base: value => validatePositiveNumber(value, 'La base de la merma'),
    height: value => validatePositiveNumber(value, 'La altura de la merma'),
    ...wasteSecondaryDataValidation,
    initialQuantity: value => validateNumber(value, 'La cantidad inicial de merma'),
    observations: wasteStockAdjustmentValidation.observations,
}

export const addGoodsReceiptMaterialValidation = {
    materialId: (value) => validateUUID(value, 'El material'),
    quantity: (value) => validateNumber(value, 'La cantidad', { minimum: DECIMAL_INPUT_FORMAT.minimumPositive }),
    costPerUnitType: (value) => validatePositiveNumber(value, 'El costo por presentación', { format: MONEY_INPUT_FORMAT }),
}

export const addMaterialValidation = {
    materialId: (value) => validateUUID(value, 'El material'),
    quantity: (value) => validateNumber(value, 'La cantidad', { minimum: DECIMAL_INPUT_FORMAT.minimumPositive }),
}

export const addGoodsIssueMaterialValidation = {
    materialId: (value) => validateUUID(value, 'El material'),
    supplierId: (value) => validateUUID(value, 'El proveedor'),
    quantity: (value) => validateNumber(value, 'La cantidad', { minimum: DECIMAL_INPUT_FORMAT.minimumPositive }),
}

const goodsReceiptHeaderValidation = {
    receivedById: (value) => validateUUID(value, 'El recibidor'),
    observations: (value) => validateTextOptional(value, FORM_FIELD_LIMITS.OBSERVATIONS, 'Las observaciones'),
    receptionDate: (value) => validateDate(value, 'La fecha de recepción'),
    invoice: validateInvoice
}

export const goodsReceiptEditValidation = {
    ...goodsReceiptHeaderValidation,
    details: value => value === undefined || (Array.isArray(value) && !value.length) ? null : validateGoodsReceiptDetailsArray(value)
}

export const goodsReceiptValidation = {
    supplierId: (value) => validateUUID(value, 'El proveedor'),
    ...goodsReceiptHeaderValidation,
    details: validateGoodsReceiptDetailsArray
}

export const goodsReceiptCorrectionValidation = {
    quantity: (value) => validatePositiveNumber(value, 'La cantidad correcta'),
    costPerUnitType: (value) => validatePositiveNumber(value, 'El costo por presentación correcto', { format: MONEY_INPUT_FORMAT })
};

export const issueHeaderValidation = {
    projectNumber: (value) => validateText({
        name: value,
        length: FORM_FIELD_LIMITS.PROJECT_NUMBER,
        fieldName: 'El número de proyecto',
        regex: PROJECT_NUMBER_PATTERN
    }),
    advisorId: (value) => validateUUID(value, 'El asesor'),
    clientId: (value) => validateUUID(value, 'El cliente'),
    departmentId: (value) => validateUUID(value, 'El área'),
    requesterId: (value) => validateUUID(value, 'El solicitante'),
    externalIssueProviderId: (value) => validateUUID(value, 'El proveedor externo'),
    observations: (value) => validateTextOptional(value, FORM_FIELD_LIMITS.OBSERVATIONS, 'Las observaciones'),
    requestDate: (value) => validateDate(value, 'La fecha de solicitud')
};

export const goodsIssueValidation = {
    ...issueHeaderValidation,
    details: validateGoodsIssueDetailsArray
}

export const consumableIssueValidation = {
    ...issueHeaderValidation,
    details: details => validateGoodsIssueDetailsArray(details, false)
};

export const wasteIssueValidation = {
    ...issueHeaderValidation,
    details: validateWasteIssueDetailsArray
};

export const addWasteIssueDetailValidation = {
    wasteId: value => validateUUID(value, 'La merma'),
    quantity: value => validatePositiveNumber(value, 'La cantidad')
};

export const issueProjectQuantityDetailsValidation = {
    projectConvertedQuantity: (value) => validatePositiveNumber(value, 'La cantidad'),
    isSupplied: value => isEmptyOrNull(value, 'El estado de surtido')
        || (typeof value === 'boolean' || value === 'true' || value === 'false' ? null : 'El estado de surtido debe ser verdadero o falso')
}

export const validateIssueSupplyQuantity = value => validatePositiveNumber(value, 'La cantidad a surtir');

export const issueReturnValidation = {
    returnQuantity: (value) => validatePositiveNumber(value, 'La cantidad a devolver'),
    observations: (value) => validateTextOptional(value, FORM_FIELD_LIMITS.OBSERVATIONS, 'Las observaciones')
};

export const clientValidation = {
    name: (value) => validateText({
        name: value,
        length: FORM_FIELD_LIMITS.CLIENT_NAME,
        fieldName: 'El nombre'
    }),
    isActive: value => validateBoolean(value, 'El estado del cliente')
}

export const createCatalogValidation = ({ entityLabel, nameMaxLength, symbolMaxLength }) => ({
    name: value => validateText({
        name: value,
        length: nameMaxLength,
        fieldName: `El nombre de ${ entityLabel }`
    }),
    symbol: value => !symbolMaxLength
        ? null
        : validateText({
            name: value,
            length: symbolMaxLength,
            fieldName: `El símbolo de ${ entityLabel }`
        }),
    isActive: value => validateBoolean(value, 'El estado')
});

const validateUserPerson = value => value == null || value === ''
    ? null
    : validateUUID(value, 'La persona vinculada');

export const userValidation = {
    name: validateUsername,
    password: validatePassword,
    personId: validateUserPerson,
    departmentId: (value) => validateUUID(value, 'El área'),
    roleId: (value) => validateUUID(value, 'El rol')
};

export const userEditValidation = {
    name: validateUsername,
    personId: validateUserPerson,
    departmentId: (value) => validateUUID(value, 'El área'),
    roleId: (value) => validateUUID(value, 'El rol')
};

export const userPasswordValidation = {
    password: validatePassword,
};

export const personValidation = {
    fullName: (value) => validateText({
        name: value,
        length: FORM_FIELD_LIMITS.PERSON_NAME,
        fieldName: 'El nombre',
        regex: PERSON_NAME_PATTERN
    }),
    accesses: validatePersonAccessesArray,
}

export const personAccessValidation = {
    /** @param {unknown} value @param {{ accesses?: Array<{ departmentId: string }> }} context */
    departmentId: (value, { accesses = [] } = {}) => {
        const requiredError = validateUUID(value, 'El área');

        if (requiredError) return requiredError;
        if (accesses.some(access => access.departmentId === value)) {
            return 'Esta área ya está en la tabla; elimine la relación existente si necesita cambiar su rol';
        }

        return null;
    },
    roleId: value => validateUUID(value, 'El rol')
};
