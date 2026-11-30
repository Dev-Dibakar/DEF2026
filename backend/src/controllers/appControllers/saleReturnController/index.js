const mongoose = require('mongoose');
const currency = require('currency.js');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const S = require('@/services/saleService');
const { applyReturn } = require('@/services/returnService');
const { scopeFilter } = require('@/middlewares/rbac');

const methods = createCRUDController('SaleReturn');
const Sale = mongoose.model('Sale');
const SaleReturn = mongoose.model('SaleReturn');
const ApprovalRequest = mongoose.model('ApprovalRequest');

// Employee: creates a pending request that the owner must approve.
// Owner: the request is approved straight away.
methods.create = S.safe(async (req, res) => {
  const { sale: saleId, type = 'return', items: rawItems, reason } = req.body;
  if (!['return', 'exchange'].includes(type)) throw new S.HttpError(400, 'Invalid type.');

  const sale = await Sale.findOne({ _id: saleId, removed: false, ...scopeFilter(Sale, req) });
  if (!sale) throw new S.HttpError(404, 'Sale not found.');
  if (sale.status !== 'completed') throw new S.HttpError(409, 'Only completed sales can be returned.');
  if (!Array.isArray(rawItems) || !rawItems.length) throw new S.HttpError(400, 'Select items to return.');

  // each returned unit is worth its share of the final (discounted) price
  const ratio = sale.subTotal > 0 ? sale.total / sale.subTotal : 1;
  const items = [];
  let refundAmount = 0;
  for (const raw of rawItems) {
    const line = sale.items.find((i) => String(i.product) === String(raw.product));
    const qty = Number(raw.quantity);
    if (!line) throw new S.HttpError(400, 'Item is not part of this sale.');
    if (!Number.isInteger(qty) || qty < 1 || qty > line.quantity - line.returnedQty)
      throw new S.HttpError(400, `Invalid return quantity for ${line.name}.`);
    const unitPrice = S.money(currency(line.price).multiply(ratio));
    items.push({ product: line.product, name: line.name, quantity: qty, unitPrice });
    refundAmount = S.money(currency(refundAmount).add(currency(unitPrice).multiply(qty)));
  }

  const saleReturn = await SaleReturn.create({
    sale: sale._id,
    shop: sale.shop._id || sale.shop,
    type,
    items,
    reason,
    refundAmount: type === 'return' ? refundAmount : 0,
    requestedBy: req.admin._id,
  });

  if (req.admin.role === 'owner') {
    await applyReturn(saleReturn, req.admin._id);
    return res.status(200).json({ success: true, result: saleReturn, message: 'Return processed.' });
  }

  await ApprovalRequest.create({
    type,
    shop: saleReturn.shop,
    requestedBy: req.admin._id,
    sale: sale._id,
    saleReturn: saleReturn._id,
    summary: `${type === 'return' ? 'Return' : 'Exchange'} on sale #${sale.number}: ${items
      .map((i) => `${i.quantity} x ${i.name}`)
      .join(', ')}`,
  });
  return res.status(202).json({
    success: true,
    result: saleReturn,
    message: 'Request sent to the owner for approval.',
  });
});

methods.update = (req, res) =>
  res.status(405).json({ success: false, result: null, message: 'Use the approvals inbox.' });
methods.delete = S.safe(async () => {
  throw new S.HttpError(403, 'Returns cannot be deleted.');
});

module.exports = methods;
