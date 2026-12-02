import { createClientDtoForEdit, createClientDtoForRegister } from "../../../dtos/clientDTO.js";
import { successCodeMessages } from "../../../shared/constants/apiSuccessCodes.js";
import { createClient, findAllClients, updateClient } from "../../../services/sales/clientService.js";
import { sanitizeEmptyStrings } from '../../../utils/formattersUtils.js';
import { getDataTableOrder, getDataTablePaging, getDataTableSearch } from "../../../utils/requestQueryUtils.js";
import { listDuplicateClientGroups, mergeClients, previewClientMerge } from '../../../services/sales/clientMergeService.js';
import { persistWriteAudit } from '../../../services/audit/auditService.js';

export const getAllClients = async (req, res) => {

    const { skip, take } = getDataTablePaging(req.query);
    const search = getDataTableSearch(req.query);
    const advisorId = req.query.advisorId || null;
    const onlyActive = req.query.onlyActive === 'true';

    const columns = ['name', 'isActive', null];
    const { orderBy, orderDir } = getDataTableOrder({
        query: req.query,
        columns
    });

    const result = await findAllClients({
        advisorId,
        onlyActive,
        skip,
        take,
        search,
        orderBy,
        orderDir
    });

    res.status(200).json(result);
};

export const registerClient = async (req, res) => {

    const clientDto = createClientDtoForRegister(req.body);
    const sanitizedClientDto = sanitizeEmptyStrings(clientDto);

    const client = await createClient({ clientDto: sanitizedClientDto });

    res.status(200).json({
        client,
        code: successCodeMessages.CREATED_CLIENT
    });
}

export const editClient = async (req, res) => {

    const { id } = req.params;
    const clientDto = createClientDtoForEdit(req.body);
    const sanitizedClientDto = sanitizeEmptyStrings(clientDto);

    const client = await updateClient({
        id,
        clientDto: sanitizedClientDto
    });

    return res.status(200).json({
        client,
        code: successCodeMessages.UPDATED_CLIENT
    });
}

export const getDuplicateClients = async (req, res) => res.json(await listDuplicateClientGroups(req.query));

export const getClientMergePreview = async (req, res) => res.json(await previewClientMerge({
    sourceId: req.params.id, targetId: req.query.targetId
}));

export const confirmClientMerge = async (req, res) => {
    const { targetId, expectedRevision, reason } = req.body ?? {};
    const result = await mergeClients({
        sourceId: req.params.id, targetId, expectedRevision, reason,
        audit: (db, changes) => persistWriteAudit({ req, statusCode: 200, db, changes })
    });
    res.locals.writeAuditCommitted = true;
    return res.json({ code: successCodeMessages.MERGED_CLIENT, ...result });
};
