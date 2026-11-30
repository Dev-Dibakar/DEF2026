const mongoose = require('mongoose');
const currency = require('currency.js');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const S = require('@/services/saleService');

const methods = createCRUDController('Sale');
const Sale = mongoose.model('Sale');
const ApprovalRequest = mongoose.model('ApprovalRequest');

methods.create = S.safe(async (req, res) => {
  const admin = req.admin;
  const body = req.body || {};
  const isEmployee = admin.role === 'employee';

  const shop = isEmployee ? admin.shop : body.shop;
  if (!shop) throw new S.HttpError(400, 'Shop is required.');

  const { items, subTotal } = await S.priceItems(body.items);

  // --- discount OR coupon (never both), and neither on EMI ---
  const discountPercent = Number(body.discountPercent || 0);
  if (!(discountPercent >= 0 && discountPercent <= 100))
    throw new S.HttpError(400, 'Discount must be between 0 and 100%.');
  const paymentType = body.paymentType === 'emi' ? 'emi' : 'cash';
  if (discountPercent > 0 && body.couponCode)
    throw new S.HttpError(400, 'Use either a discount or a coupon, not both.');
  if (paymentType === 'emi' && (discountPercent > 0 || body.couponCode))
    throw new S.HttpError(400, 'Discounts and coupons are not available on EMI sales.');

  const discountAmount = S.money(currency(subTotal).multiply(discountPercent / 100));
  const afterDiscount = S.money(currency(subTotal).subtract(discountAmount));
  const coupon = await S.findCoupon(body.couponCode);
  const couponAmount = S.couponAmountFor(coupon, afterDiscount);
  const couponPercent = subTotal > 0 ? (couponAmount / subTotal) * 100 : 0;
  const total = S.money(currency(afterDiscount).subtract(couponAmount));

  // Beyond the employee's own limits, the owner has to approve.
  const overDiscount = isEmployee && discountPercent > (admin.discountLimit || 0);
  const overCoupon = isEmployee && couponAmount > 0 && couponPercent > (admin.couponLimit || 0);
  const overLimit = overDiscount || overCoupon;

  // --- payment mode ---
  let emi;
  let grandTotal = total;
  let initialPayment;
  if (paymentType === 'emi') {
    const built = await S.buildEmi({ planId: body.emiPlan, total, downPayment: body.downPayment });
    emi = built.emi;
    grandTotal = S.money(currency(total).add(built.interestAmount));
    initialPayment = built.down;
  } else {
    initialPayment = body.paidAmount === undefined || body.paidAmount === '' ? grandTotal : Number(body.paidAmount);
    if (!(initialPayment >= 0 && initialPayment <= grandTotal))
      throw new S.HttpError(400, 'Paid amount must be between 0 and the total.');
  }

  await S.assertStockAvailable(shop, items);

  const sale = await Sale.create({
    number: await S.nextSaleNumber(),
    shop,
    soldBy: admin._id,
    client: body.client || undefined,
    items,
    subTotal,
    discountPercent,
    discountAmount,
    couponCode: coupon ? coupon.code : undefined,
    couponAmount,
    total,
    paymentType,
    emi,
    grandTotal,
    initialPayment,
    due: grandTotal,
    notes: body.notes,
    status: overLimit ? 'awaiting_approval' : 'completed',
  });

  if (overLimit) {
    await ApprovalRequest.create({
      type: 'discount',
      shop,
      requestedBy: admin._id,
      sale: sale._id,
      requestedDiscountPercent: overCoupon ? Number(couponPercent.toFixed(2)) : discountPercent,
      summary: overCoupon
        ? `Coupon ${coupon.code} (${couponPercent.toFixed(1)}% off) on sale #${sale.number} (your coupon limit: ${admin.couponLimit || 0}%)`
        : `${discountPercent}% discount on sale #${sale.number} (your limit: ${admin.discountLimit || 0}%)`,
    });
    return res.status(202).json({
      success: true,
      result: sale,
      message: 'This is above your limit. Sent to the owner for approval; stock is not deducted yet.',
    });
  }

  await S.finalizeSale(sale, admin._id);
  return res.status(200).json({ success: true, result: sale, message: 'Sale completed.' });
});

// Sales are never edited or deleted by hand: corrections go through returns/approvals.
methods.update = (req, res) =>
  res.status(405).json({ success: false, result: null, message: 'Sales cannot be edited. Use a return request.' });
methods.delete = S.safe(async (req, res) => {
  if (req.admin.role !== 'owner') throw new S.HttpError(403, 'Only the owner can delete records.');
  const sale = await Sale.findOne({ _id: req.params.id, removed: false });
  if (!sale) throw new S.HttpError(404, 'No document found');
  if (sale.status === 'completed' && sale.paid > 0)
    throw new S.HttpError(409, 'A sale with payments cannot be deleted. Use a return instead.');
  sale.removed = true;
  await sale.save();
  return res.status(200).json({ success: true, result: sale, message: 'Deleted' });
});

module.exports = methods;
