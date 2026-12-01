import { createIssueExternalEntry, editExternalIssueProvider, listIssueExternalEntries } from '../../../services/warehouse/issues/issueExternalDirectoryService.js';
import { getDataTablePaging, getDataTableSearch } from '../../../utils/requestQueryUtils.js';

export const listExternalIssueEntries = async (req, res) => res.json(await listIssueExternalEntries({
    accesses: req.user.accesses,
    providerId: req.params.providerId,
    departmentId: req.query.departmentId,
    management: !req.params.providerId && req.query.management === 'true',
    search: getDataTableSearch(req.query),
    ...getDataTablePaging(req.query)
}));

export const registerExternalIssueEntry = async (req, res) => res.status(201).json({
    entry: await createIssueExternalEntry({
        accesses: req.user.accesses, providerId: req.params.providerId,
        name: req.body.name, departmentId: req.body.departmentId
    })
});

export const updateExternalIssueProvider = async (req, res) => res.json({
    entry: await editExternalIssueProvider({
        accesses: req.user.accesses, id: req.params.providerId, name: req.body.name,
        departmentId: req.body.departmentId, isActive: req.body.isActive, expectedVersion: req.body.expectedVersion
    })
});
