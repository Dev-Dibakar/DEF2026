const mongoose = require('mongoose');
const currency = require('currency.js');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const S = require('@/services/saleService');
const { scopeFilter } = require('@/middlewares/rbac');

const methods = createCRUDController('SalePayment');
const Sale = mongoose.model('Sale');

// Records a due / partial / EMI instalment payment against a completed sale.
methods.create = S.safe(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!(amount > 0)) throw new S.HttpError(400, 'Amount must be greater than 0.');

  const sale = await Sale.findOne({ _id: req.body.sale, removed: false, ...scopeFilter(Sale, req) });
  if (!sale) throw new S.HttpError(404, 'Sale not found.');
  if (sale.status !== 'completed') throw new S.HttpError(409, 'This sale cannot take payments.');
  if (amount > sale.due) throw new S.HttpError(400, `The most you can collect is ${sale.due}.`);

  const kind = sale.paymentType === 'emi' ? 'emi' : 'due';
  if (kind === 'emi') S.allocateToInstallments(sale, amount);

  const payment = await mongoose.model('SalePayment').create({
    sale: sale._id,
    shop: sale.shop._id || sale.shop,
    receivedBy: req.admin._id,
    kind,
    amount,
    note: req.body.note,
  });

  sale.paid = S.money(currency(sale.paid).add(amount));
  sale.due = S.money(currency(sale.grandTotal).subtract(sale.paid));
  sale.paymentStatus = S.statusFor(sale.grandTotal, sale.paid);
  sale.updated = new Date();
  await sale.save();

  return res.status(200).json({ success: true, result: payment, message: 'Payment recorded.' });
});

// Payments are a ledger: no edits, owner-only soft delete is not offered either.
methods.update = (req, res) =>
  res.status(405).json({ success: false, result: null, message: 'Payments cannot be edited.' });
methods.delete = (req, res) =>
  res.status(405).json({ success: false, result: null, message: 'Payments cannot be deleted.' });

module.exports = methods;
