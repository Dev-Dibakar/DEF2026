const mongoose = require('mongoose');
const currency = require('currency.js');

const Sale = mongoose.model('Sale');
const SalePayment = mongoose.model('SalePayment');
const StockLevel = mongoose.model('StockLevel');
const Product = mongoose.model('Product');
const Coupon = mongoose.model('Coupon');
const EmiPlan = mongoose.model('EmiPlan');

const money = (v) => currency(v).value;
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const nextSaleNumber = async () => {
  const last = await Sale.findOne({}).sort({ number: -1 }).select('number').lean();
  return (last ? last.number : 0) + 1;
};

// ---- pricing ---------------------------------------------------------------
// Prices always come from the product catalog, never from the client.
const priceItems = async (rawItems) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0)
    throw new HttpError(400, 'Add at least one item.');
  const ids = rawItems.map((i) => i.product);
  const products = await Product.find({ _id: { $in: ids }, removed: false, enabled: true });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const items = rawItems.map((raw) => {
    const p = byId.get(String(raw.product));
    if (!p) throw new HttpError(400, 'One of the products no longer exists.');
    const quantity = Number(raw.quantity);
    if (!Number.isInteger(quantity) || quantity < 1)
      throw new HttpError(400, `Invalid quantity for ${p.name}.`);
    return {
      product: p._id,
      name: p.name,
      quantity,
      price: p.price,
      total: money(currency(p.price).multiply(quantity)),
    };
  });
  const subTotal = items.reduce((s, i) => money(currency(s).add(i.total)), 0);
  return { items, subTotal };
};

const findCoupon = async (code) => {
  if (!code) return null;
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase(), removed: false, enabled: true });
  if (!coupon) throw new HttpError(400, 'Coupon is not valid.');
  if (coupon.expiresAt && coupon.expiresAt < new Date())
    throw new HttpError(400, 'Coupon has expired.');
  return coupon;
};

const couponAmountFor = (coupon, base) => {
  if (!coupon) return 0;
  const raw = coupon.type === 'percent' ? currency(base).multiply(coupon.value / 100).value : coupon.value;
  return money(Math.min(raw, base));
};

// ---- EMI -------------------------------------------------------------------
const buildEmi = async ({ planId, total, downPayment }) => {
  const plan = await EmiPlan.findOne({ _id: planId, removed: false, enabled: true });
  if (!plan) throw new HttpError(400, 'Select a valid EMI plan.');
  const down = money(downPayment || 0);
  const minDown = money(currency(total).multiply(plan.minDownPaymentPercent / 100));
  if (down < minDown)
    throw new HttpError(400, `Minimum down payment for this plan is ${minDown}.`);
  if (down > total) throw new HttpError(400, 'Down payment cannot exceed the total.');

  const financed = money(currency(total).subtract(down));
  const interestAmount = money(currency(financed).multiply(plan.interestRate / 100));
  const toSplit = money(currency(financed).add(interestAmount));
  const each = Math.floor((toSplit / plan.months) * 100) / 100;

  const installments = [];
  let running = 0;
  const start = new Date();
  for (let n = 1; n <= plan.months; n++) {
    const dueDate = new Date(start);
    dueDate.setMonth(dueDate.getMonth() + n);
    const amount = n === plan.months ? money(currency(toSplit).subtract(running)) : each;
    running = money(currency(running).add(amount));
    installments.push({ no: n, dueDate, amount, paid: 0 });
  }
  return {
    emi: {
      plan: plan._id,
      planName: plan.name,
      months: plan.months,
      interestRate: plan.interestRate,
      downPayment: down,
      interestAmount,
      installments,
    },
    interestAmount,
    down,
  };
};

// ---- stock -----------------------------------------------------------------
// Atomic decrement; throws (and rolls back earlier lines) if any line is short.
const deductStock = async (shop, items) => {
  const done = [];
  try {
    for (const it of items) {
      const res = await StockLevel.updateOne(
        { shop, product: it.product, removed: false, quantity: { $gte: it.quantity } },
        { $inc: { quantity: -it.quantity }, $set: { updated: new Date() } }
      );
      if (res.modifiedCount !== 1) throw new HttpError(409, `Not enough stock for ${it.name}.`);
      done.push(it);
    }
  } catch (e) {
    for (const it of done)
      await StockLevel.updateOne({ shop, product: it.product }, { $inc: { quantity: it.quantity } });
    throw e;
  }
};

const addStock = async (shop, product, quantity) =>
  StockLevel.findOneAndUpdate(
    { shop, product },
    { $inc: { quantity }, $set: { updated: new Date(), removed: false } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

const assertStockAvailable = async (shop, items) => {
  for (const it of items) {
    const row = await StockLevel.findOne({ shop, product: it.product, removed: false });
    if (!row || row.quantity < it.quantity)
      throw new HttpError(409, `Not enough stock for ${it.name} (available: ${row ? row.quantity : 0}).`);
  }
};

// ---- payments --------------------------------------------------------------
const statusFor = (grandTotal, paid) =>
  paid <= 0 ? 'unpaid' : money(currency(grandTotal).subtract(paid)) <= 0 ? 'paid' : 'partially';

// Allocates money to EMI installments oldest-first.
const allocateToInstallments = (sale, amount) => {
  let left = amount;
  for (const inst of sale.emi.installments) {
    if (left <= 0) break;
    const room = money(currency(inst.amount).subtract(inst.paid));
    const take = Math.min(room, left);
    inst.paid = money(currency(inst.paid).add(take));
    left = money(currency(left).subtract(take));
  }
};

const recordPayment = async (sale, { amount, kind, receivedBy, note }) => {
  await SalePayment.create({ sale: sale._id, shop: sale.shop._id || sale.shop, receivedBy, kind, amount, note });
};

// Turns an approved/validated sale into a real one: stock out, first payment in.
const finalizeSale = async (sale, receivedBy) => {
  const shopId = sale.shop._id || sale.shop;
  await deductStock(shopId, sale.items);

  const first = sale.initialPayment || 0;
  if (first > 0) {
    await recordPayment(sale, {
      amount: first,
      kind: sale.paymentType === 'emi' ? 'down' : 'sale',
      receivedBy,
    });
  }
  sale.paid = first;
  sale.due = money(currency(sale.grandTotal).subtract(first));
  sale.paymentStatus = statusFor(sale.grandTotal, first);
  sale.status = 'completed';
  sale.updated = new Date();
  await sale.save();
  return sale;
};

module.exports = {
  HttpError,
  money,
  nextSaleNumber,
  priceItems,
  findCoupon,
  couponAmountFor,
  buildEmi,
  deductStock,
  addStock,
  assertStockAvailable,
  statusFor,
  allocateToInstallments,
  recordPayment,
  finalizeSale,
};

// Wrap a controller so HttpError becomes a clean JSON response.
module.exports.safe = (fn) => async (req, res) => {
  try {
    return await fn(req, res);
  } catch (e) {
    if (e instanceof HttpError)
      return res.status(e.status).json({ success: false, result: null, message: e.message });
    throw e;
  }
};
