import express from 'express';
import {
    getAllConsumableGoodsIssues, getConsumableGoodsIssue,
    registerConsumableGoodsIssue,
    editConsumableGoodsIssue,
    editConsumableGoodsIssueHeader,
    editConsumableGoodsIssueDetails,
    registerConsumableGoodsIssueDetails,
    registerConsumableGoodsIssueDetailReturn
} from '../../../../../controllers/api/warehouse/goodsIssues/consumables/consumableGoodsIssueController.js';
import { createGoodsIssueRouteMiddleware } from '../shared/goodsIssueRouteMiddleware.js';

const goodsIssueRouteMiddleware = createGoodsIssueRouteMiddleware({ requireSupplier: false });

const router = express.Router();

router.get(
    '/:id',
    ...goodsIssueRouteMiddleware.list,
    getConsumableGoodsIssue
);

router.get(
    '/',
    ...goodsIssueRouteMiddleware.list,
    getAllConsumableGoodsIssues
);

router.post(
    '/',
    ...goodsIssueRouteMiddleware.register,
    registerConsumableGoodsIssue
);

router.patch(
    '/:id',
    ...goodsIssueRouteMiddleware.edit,
    editConsumableGoodsIssue
);

router.patch(
    '/:id/header',
    ...goodsIssueRouteMiddleware.editHeader,
    editConsumableGoodsIssueHeader
);

router.patch(
    '/:id/details',
    ...goodsIssueRouteMiddleware.editDetails,
    editConsumableGoodsIssueDetails
);

router.post(
    '/:id/details',
    ...goodsIssueRouteMiddleware.appendDetails,
    registerConsumableGoodsIssueDetails
);

router.patch(
    '/:id/details/:detailId/returns',
    ...goodsIssueRouteMiddleware.returnDetail,
    registerConsumableGoodsIssueDetailReturn
);

export default router;
