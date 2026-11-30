import { AppError } from '../AppError.js';

export class IssueSupplyQuantityConflict extends AppError {
    constructor() {
        super('La cantidad a surtir debe ser positiva y no superar el saldo pendiente del detalle.', 'ISSUE_SUPPLY_QUANTITY_CONFLICT', 409);
    }
}

export class IssueRollCutConflict extends AppError {
    constructor(message = 'Seleccione un rollo válido y capture el largo completo de cada tira.') {
        super(message, 'ISSUE_ROLL_CUT_CONFLICT', 409);
    }
}
