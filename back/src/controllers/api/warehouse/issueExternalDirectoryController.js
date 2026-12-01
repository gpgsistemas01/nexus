import { createIssueExternalEntry, listIssueExternalEntries } from '../../../services/warehouse/issues/issueExternalDirectoryService.js';
import { getDataTablePaging, getDataTableSearch } from '../../../utils/requestQueryUtils.js';

export const listExternalIssueEntries = async (req, res) => res.json(await listIssueExternalEntries({
    accesses: req.user.accesses,
    providerId: req.params.providerId,
    search: getDataTableSearch(req.query),
    ...getDataTablePaging(req.query)
}));

export const registerExternalIssueEntry = async (req, res) => res.status(201).json({
    entry: await createIssueExternalEntry({ accesses: req.user.accesses, providerId: req.params.providerId, name: req.body.name })
});
