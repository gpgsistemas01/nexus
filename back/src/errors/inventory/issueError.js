import { AppError } from '../AppError.js';

export class IssueCanceledConflict extends AppError {
    constructor() {
        super('La salida está cancelada y sólo puede consultarse.', 'ISSUE_CANCELED_CONFLICT', 409);
    }
}

export class IssueAppendDetailsConflict extends AppError {
    constructor() {
        super('Para agregar detalles, la salida debe estar surtida por completo.', 'ISSUE_APPEND_DETAILS_CONFLICT', 409);
    }
}

export class IssueDocumentEditConflict extends AppError {
    constructor(message) {
        super(message, 'ISSUE_DOCUMENT_EDIT_CONFLICT', 409);
    }
}
