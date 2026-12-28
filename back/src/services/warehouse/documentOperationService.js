import { executeInventoryOperation, markInventoryOperationRejected } from './inventoryOperationService.js';

export const executeDocumentOperation = ({ operation, command, authorizeReplay }, execute) => {
    const { operationId, userId, audit } = operation ?? {};

    return executeInventoryOperation({
        model: 'documentOperation',
        operationId,
        userId,
        // El DTO puede contener valores serializables por JSON, como fechas.
        command: operationId && JSON.parse(JSON.stringify(command)),
        authorizeReplay,
        execute: async tx => {
            let result;
            try {
                result = await execute(tx);
            } catch (err) {
                // Sólo un error de negocio de la propia escritura confirma que este intento se revierte.
                throw markInventoryOperationRejected({ err, operationId });
            }

            if (audit) await audit(tx);
            return result;
        }
    });
};
