const mongoose = require('mongoose');
const currency = require('currency.js');
const { money, addStock, recordPayment } = require('./saleService');

const Sale = mongoose.model('Sale');
const SaleReturn = mongoose.model('SaleReturn');

// Restock the items, refund the customer (returns only), update the sale.
const applyReturn = async (saleReturn, decidedBy) => {
  const sale = await Sale.findById(saleReturn.sale._id || saleReturn.sale);
  const shopId = sale.shop._id || sale.shop;

  for (const line of saleReturn.items) {
    const item = sale.items.find((i) => String(i.product) === String(line.product));
    if (!item || item.returnedQty + line.quantity > item.quantity) {
      saleReturn.status = 'rejected';
      saleReturn.decisionNote = 'Quantity exceeds what was sold.';
      await saleReturn.save();
      throw new Error('Return quantity exceeds what was sold.');
    }
  }

  for (const line of saleReturn.items) {
    const item = sale.items.find((i) => String(i.product) === String(line.product));
    item.returnedQty += line.quantity;
    await addStock(shopId, line.product, line.quantity);
  }

  // Refund can never exceed what the customer actually paid.
  let refund = 0;
  if (saleReturn.type === 'return') {
    const refundable = money(currency(sale.paid).subtract(sale.refunded));
    refund = Math.min(saleReturn.refundAmount, Math.max(refundable, 0));
    if (refund > 0) {
      await recordPayment(sale, { amount: -refund, kind: 'refund', receivedBy: decidedBy, note: 'Return refund' });
      sale.refunded = money(currency(sale.refunded).add(refund));
    }
  }
  const allBack = sale.items.every((i) => i.returnedQty >= i.quantity);
  if (allBack) sale.status = 'returned';
  sale.updated = new Date();
  await sale.save();

  saleReturn.status = 'approved';
  saleReturn.decidedBy = decidedBy;
  saleReturn.refundAmount = refund;
  saleReturn.updated = new Date();
  await saleReturn.save();
  return saleReturn;
};

module.exports = { applyReturn };
