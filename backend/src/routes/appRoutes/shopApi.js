const express = require('express');
const { catchErrors } = require('@/handlers/errorHandlers');
const { requireOwner } = require('@/middlewares/rbac');
const c = require('@/controllers/coreControllers/shopController');

const router = express.Router();

router.route('/approvalrequest/decide/:id').patch(requireOwner, catchErrors(c.decideApproval));

router.route('/stock/availability').get(catchErrors(c.availability));
router.route('/stock/adjust').post(catchErrors(c.adjustStock));
router.route('/coupon/validate').get(catchErrors(c.validateCoupon));

router.route('/employee/list').get(requireOwner, catchErrors(c.listEmployees));
router.route('/employee/create').post(requireOwner, catchErrors(c.createEmployee));
router.route('/employee/update/:id').patch(requireOwner, catchErrors(c.updateEmployee));
router.route('/employee/delete/:id').delete(requireOwner, catchErrors(c.removeEmployee));

router.route('/report/daily-cash').get(catchErrors(c.dailyCash));
router.route('/report/sellers').get(catchErrors(c.sellers));
router.route('/report/stock').get(catchErrors(c.stock));
router.route('/report/concessions').get(requireOwner, catchErrors(c.concessions));
router.route('/report/overview').get(catchErrors(c.overview));
router.route('/report/dashboard').get(catchErrors(c.dashboard));

module.exports = router;
