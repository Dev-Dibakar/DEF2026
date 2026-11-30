const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const currency = require('currency.js');
const { generate: uniqueId } = require('shortid');
const S = require('@/services/saleService');
const { applyReturn } = require('@/services/returnService');
const { scopeFilter } = require('@/middlewares/rbac');

const Admin = mongoose.model('Admin');
const AdminPassword = mongoose.model('AdminPassword');
const Shop = mongoose.model('Shop');
const Sale = mongoose.model('Sale');
const SaleReturn = mongoose.model('SaleReturn');
const SalePayment = mongoose.model('SalePayment');
const StockLevel = mongoose.model('StockLevel');
const ApprovalRequest = mongoose.model('ApprovalRequest');
const Coupon = mongoose.model('Coupon');

const ok = (res, result, message = 'OK') => res.status(200).json({ success: true, result, message });

// ---------- approvals (owner) ----------
exports.decideApproval = S.safe(async (req, res) => {
  const { decision, note } = req.body;
  if (!['approved', 'rejected'].includes(decision)) throw new S.HttpError(400, 'Invalid decision.');

  const request = await ApprovalRequest.findOne({ _id: req.params.id, removed: false });
  if (!request) throw new S.HttpError(404, 'Request not found.');
  if (request.status !== 'pending') throw new S.HttpError(409, 'This request was already decided.');

  if (request.type === 'discount') {
    const sale = await Sale.findById(request.sale._id || request.sale);
    if (decision === 'approved') {
      try {
        await S.assertStockAvailable(sale.shop._id || sale.shop, sale.items);
        await S.finalizeSale(sale, req.admin._id);
      } catch (e) {
        if (e instanceof S.HttpError) throw e;
        throw e;
      }
    } else {
      sale.status = 'rejected';
      await sale.save();
    }
  } else {
    const saleReturn = await SaleReturn.findById(request.saleReturn);
    if (decision === 'approved') {
      try {
        await applyReturn(saleReturn, req.admin._id);
      } catch (e) {
        throw new S.HttpError(409, e.message);
      }
    } else {
      saleReturn.status = 'rejected';
      saleReturn.decidedBy = req.admin._id;
      saleReturn.decisionNote = note;
      await saleReturn.save();
    }
  }

  request.status = decision;
  request.decidedBy = req.admin._id;
  request.decisionNote = note;
  request.decidedAt = new Date();
  await request.save();
  return ok(res, request, `Request ${decision}.`);
});

// ---------- stock ----------
// Employee: own shop only. Owner: any shop. mode "add" adds units, "set" replaces the count.
exports.adjustStock = S.safe(async (req, res) => {
  const { product, quantity, mode = 'add' } = req.body;
  const shop = req.admin.role === 'employee' ? req.admin.shop : req.body.shop;
  const qty = Number(quantity);
  if (!shop) throw new S.HttpError(400, 'Shop is required.');
  if (!Number.isInteger(qty)) throw new S.HttpError(400, 'Quantity must be a whole number.');
  if (!(await mongoose.model('Product').exists({ _id: product, removed: false })))
    throw new S.HttpError(404, 'Product not found.');

  let row;
  if (mode === 'set') {
    if (qty < 0) throw new S.HttpError(400, 'Quantity cannot be negative.');
    row = await StockLevel.findOneAndUpdate(
      { shop, product },
      { $set: { quantity: qty, updated: new Date(), removed: false } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } else {
    if (qty <= 0) throw new S.HttpError(400, 'Quantity to add must be positive.');
    row = await S.addStock(shop, product, qty);
  }
  return ok(res, row, 'Stock updated.');
});

// ---------- coupons ----------
exports.validateCoupon = S.safe(async (req, res) => {
  const coupon = await S.findCoupon(req.query.code);
  if (!coupon) throw new S.HttpError(400, 'Enter a coupon code.');
  return ok(res, { code: coupon.code, type: coupon.type, value: coupon.value });
});

// ---------- employees (owner) ----------
const employeeView = (a) => ({
  _id: a._id,
  name: a.name,
  surname: a.surname,
  email: a.email,
  phone: a.phone,
  shop: a.shop,
  discountLimit: a.discountLimit,
  couponLimit: a.couponLimit,
  permissions: a.permissions,
  enabled: a.enabled,
  created: a.created,
});

exports.listEmployees = async (req, res) => {
  const rows = await Admin.find({ role: 'employee', removed: false }).sort({ created: -1 }).lean();
  return ok(res, rows.map(employeeView));
};

const validateEmployeeBody = async (b, { creating }) => {
  if (creating && !(b.email && b.name && b.password)) throw new S.HttpError(400, 'Name, email and password are required.');
  if (b.password && String(b.password).length < 6) throw new S.HttpError(400, 'Password must be at least 6 characters.');
  if (b.shop && !(await Shop.exists({ _id: b.shop, removed: false }))) throw new S.HttpError(400, 'Shop not found.');
  for (const f of ['discountLimit', 'couponLimit'])
    if (b[f] !== undefined && !(b[f] >= 0 && b[f] <= 100)) throw new S.HttpError(400, 'Limits must be between 0 and 100%.');
};

exports.createEmployee = S.safe(async (req, res) => {
  const b = req.body;
  await validateEmployeeBody(b, { creating: true });
  if (!b.shop) throw new S.HttpError(400, 'Assign the employee to a shop.');
  const email = String(b.email).toLowerCase().trim();
  if (await Admin.exists({ email, removed: false })) throw new S.HttpError(409, 'This email is already in use.');

  const admin = await Admin.create({
    email,
    name: b.name,
    surname: b.surname,
    phone: b.phone,
    role: 'employee',
    enabled: true,
    shop: b.shop,
    discountLimit: b.discountLimit || 0,
    couponLimit: b.couponLimit || 0,
    permissions: { addProduct: b.permissions?.addProduct !== false, editProduct: !!b.permissions?.editProduct },
  });
  const salt = uniqueId();
  await AdminPassword.create({
    user: admin._id,
    salt,
    password: bcrypt.hashSync(salt + b.password),
    emailVerified: true,
  });
  return ok(res, employeeView(admin), 'Employee created.');
});

exports.updateEmployee = S.safe(async (req, res) => {
  const b = req.body;
  await validateEmployeeBody(b, { creating: false });
  const admin = await Admin.findOne({ _id: req.params.id, role: 'employee', removed: false });
  if (!admin) throw new S.HttpError(404, 'Employee not found.');

  for (const f of ['name', 'surname', 'phone', 'shop', 'discountLimit', 'couponLimit', 'enabled']) if (b[f] !== undefined) admin[f] = b[f];
  if (b.permissions) admin.permissions = { ...admin.permissions?.toObject?.(), ...b.permissions };
  await admin.save();

  const pw = await AdminPassword.findOne({ user: admin._id });
  if (b.password) {
    const salt = uniqueId();
    pw.salt = salt;
    pw.password = bcrypt.hashSync(salt + b.password);
    pw.loggedSessions = [];
    await pw.save();
  } else if (b.enabled === false) {
    pw.loggedSessions = []; // kick active sessions out
    await pw.save();
  }
  return ok(res, employeeView(admin), 'Employee updated.');
});

exports.removeEmployee = S.safe(async (req, res) => {
  const admin = await Admin.findOne({ _id: req.params.id, role: 'employee', removed: false });
  if (!admin) throw new S.HttpError(404, 'Employee not found.');
  admin.removed = true;
  admin.enabled = false;
  await admin.save();
  await AdminPassword.updateOne({ user: admin._id }, { $set: { loggedSessions: [] } });
  return ok(res, employeeView(admin), 'Employee removed.');
});

// ---------- reports ----------
const dayRange = (dateStr) => {
  const d = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  d.setHours(0, 0, 0, 0);
  const end = new Date(d);
  end.setDate(end.getDate() + 1);
  return [d, end];
};

const shopMatch = (req) => {
  const f = scopeFilter(Sale, req);
  return f.shop ? { shop: new mongoose.Types.ObjectId(String(f.shop)) } : {};
};

// Cash collected on a day, per shop, split by kind (sale / down / due / emi / refund)
exports.dailyCash = async (req, res) => {
  const [from, to] = dayRange(req.query.date);
  const rows = await SalePayment.aggregate([
    { $match: { removed: false, date: { $gte: from, $lt: to }, ...shopMatch(req) } },
    { $group: { _id: { shop: '$shop', kind: '$kind' }, amount: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const shops = await Shop.find({ removed: false }).lean();
  const names = new Map(shops.map((s) => [String(s._id), s.name]));
  const byShop = {};
  for (const r of rows) {
    const id = String(r._id.shop);
    byShop[id] = byShop[id] || { shop: id, shopName: names.get(id), total: 0, byKind: {} };
    byShop[id].byKind[r._id.kind] = r.amount;
    byShop[id].total = S.money(currency(byShop[id].total).add(r.amount));
  }
  const list = Object.values(byShop);
  const grandTotal = list.reduce((s, r) => S.money(currency(s).add(r.total)), 0);
  return ok(res, { date: from, shops: list, grandTotal });
};

// Sales per seller in a date range
exports.sellers = async (req, res) => {
  const from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : dayRange()[0];
  const to = req.query.to ? new Date(`${req.query.to}T00:00:00`) : dayRange()[0];
  to.setDate(to.getDate() + 1);
  const rows = await Sale.aggregate([
    { $match: { removed: false, status: 'completed', date: { $gte: from, $lt: to }, ...shopMatch(req) } },
    {
      $group: {
        _id: '$soldBy',
        sales: { $sum: 1 },
        revenue: { $sum: '$grandTotal' },
        collected: { $sum: '$paid' },
        discountAmount: { $sum: '$discountAmount' },
        couponAmount: { $sum: '$couponAmount' },
      },
    },
    { $sort: { revenue: -1 } },
  ]);
  const admins = await Admin.find({ _id: { $in: rows.map((r) => r._id) } }).populate('shop').lean();
  const info = new Map(admins.map((a) => [String(a._id), a]));
  const emp = req.admin.role === 'employee';
  return ok(
    res,
    rows.map((r) => {
      const a = info.get(String(r._id)) || {};
      return {
        seller: r._id,
        name: [a.name, a.surname].filter(Boolean).join(' '),
        shopName: a.shop?.name,
        sales: r.sales,
        revenue: r.revenue,
        collected: r.collected,
        discountGiven: S.money(currency(r.discountAmount).add(r.couponAmount)),
        ...(emp ? { revenue: undefined, collected: undefined, discountGiven: undefined } : {}),
      };
    })
  );
};

exports.stock = async (req, res) => {
  const rows = await StockLevel.find({ removed: false, ...scopeFilter(StockLevel, req) }).lean({ autopopulate: true });
  return ok(res, rows);
};

exports.dashboard = async (req, res) => {
  const [from, to] = dayRange();
  const match = shopMatch(req);
  const [sales, cash, pending, overdue, low] = await Promise.all([
    Sale.aggregate([
      { $match: { removed: false, status: 'completed', date: { $gte: from, $lt: to }, ...match } },
      { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: '$grandTotal' } } },
    ]),
    SalePayment.aggregate([
      { $match: { removed: false, date: { $gte: from, $lt: to }, ...match } },
      { $group: { _id: null, amount: { $sum: '$amount' } } },
    ]),
    ApprovalRequest.countDocuments({ removed: false, status: 'pending', ...(req.admin.role === 'employee' ? { requestedBy: req.admin._id } : {}) }),
    Sale.countDocuments({
      removed: false,
      status: 'completed',
      paymentType: 'emi',
      due: { $gt: 0 },
      'emi.installments': { $elemMatch: { dueDate: { $lt: new Date() }, $expr: { $lt: ['$paid', '$amount'] } } },
      ...match,
    }).catch(() => 0),
    StockLevel.countDocuments({ removed: false, quantity: { $lte: 2 }, ...scopeFilter(StockLevel, req) }),
  ]);
  const out = {
    salesToday: sales[0]?.count || 0,
    revenueToday: sales[0]?.revenue || 0,
    cashToday: cash[0]?.amount || 0,
    pendingApprovals: pending,
    overdueEmi: overdue,
    lowStock: low,
  };
  if (req.admin.role === 'employee') {
    const todays = await Sale.find({ removed: false, status: 'completed', date: { $gte: from, $lt: to }, ...match }).lean();
    out.itemsToday = todays.reduce((n, x) => n + x.items.reduce((m, i) => m + i.quantity, 0), 0);
    delete out.revenueToday;
    delete out.cashToday;
  }
  return ok(res, out);
};

// Chart data for the dashboard: daily revenue/cash, per-shop revenue, top products, categories.
exports.overview = async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);
  const [today] = dayRange();
  const from = new Date(today);
  from.setDate(from.getDate() - (days - 1));
  const to = new Date(today);
  to.setDate(to.getDate() + 1);
  const match = shopMatch(req);

  const [sales, payments, shops, products] = await Promise.all([
    Sale.find({ removed: false, status: 'completed', date: { $gte: from, $lt: to }, ...match }).lean(),
    SalePayment.find({ removed: false, date: { $gte: from, $lt: to }, ...match }).lean(),
    Shop.find({ removed: false }).lean(),
    mongoose.model('Product').find({ removed: false }).lean(),
  ]);

  const key = (d) => {
    const x = new Date(d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const daily = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(from);
    d.setDate(d.getDate() + i);
    daily[key(d)] = { date: key(d), revenue: 0, cash: 0, sales: 0, items: 0 };
  }
  const shopName = new Map(shops.map((s) => [String(s._id), s.name]));
  const category = new Map(products.map((p) => [String(p._id), p.category || 'other']));
  const byShop = {};
  const byProduct = {};
  const byCategory = {};
  const byType = { cash: 0, emi: 0 };
  const catQty = {};
  const branch = {};
  const b = (id) => (branch[id] = branch[id] || { shopId: id, name: shopName.get(id) || 'Shop', revenue: 0, cash: 0, sales: 0, discount: 0, coupon: 0, stockUnits: 0, productsAvailable: 0, lowStock: 0 });

  for (const s of sales) {
    const d = daily[key(s.date)];
    if (d) { d.revenue = S.money(currency(d.revenue).add(s.grandTotal)); d.sales += 1; d.items += s.items.reduce((n, i) => n + i.quantity, 0); }
    const sn = shopName.get(String(s.shop)) || 'Shop';
    byShop[sn] = S.money(currency(byShop[sn] || 0).add(s.grandTotal));
    byType[s.paymentType] = (byType[s.paymentType] || 0) + 1;
    const bb = b(String(s.shop));
    bb.revenue = S.money(currency(bb.revenue).add(s.grandTotal));
    bb.sales += 1;
    bb.discount = S.money(currency(bb.discount).add(s.discountAmount || 0));
    bb.coupon = S.money(currency(bb.coupon).add(s.couponAmount || 0));
    const ratio = s.subTotal > 0 ? s.total / s.subTotal : 1;
    for (const it of s.items) {
      const p = (byProduct[it.name] = byProduct[it.name] || { name: it.name, quantity: 0, revenue: 0 });
      p.quantity += it.quantity;
      p.revenue = S.money(currency(p.revenue).add(it.total * ratio));
      const c = category.get(String(it.product)) || 'other';
      byCategory[c] = S.money(currency(byCategory[c] || 0).add(it.total * ratio));
      catQty[c] = (catQty[c] || 0) + it.quantity;
    }
  }
  for (const p of payments) {
    const d = daily[key(p.date)];
    if (d) d.cash = S.money(currency(d.cash).add(p.amount));
    const bb = b(String(p.shop));
    bb.cash = S.money(currency(bb.cash).add(p.amount));
  }

  // stock position per branch (owner sees every branch)
  const stockRows = await StockLevel.find({ removed: false, ...scopeFilter(StockLevel, req) }).lean();
  for (const r of stockRows) {
    const bb = b(String(r.shop));
    bb.stockUnits += r.quantity;
    if (r.quantity > 0) bb.productsAvailable += 1;
    if (r.quantity <= 2) bb.lowStock += 1;
  }
  for (const s of shops) if (req.admin.role === 'owner' || String(s._id) === String(req.admin.shop)) b(String(s._id));

  if (req.admin.role === 'employee') {
    // employees never see money: counts and quantities only
    return ok(res, {
      days,
      daily: Object.values(daily).map(({ date, sales, items }) => ({ date, sales, items })),
      shops: [],
      branches: [],
      topProducts: Object.values(byProduct).sort((a, b2) => b2.quantity - a.quantity).slice(0, 6).map(({ name, quantity }) => ({ name, quantity })),
      categories: Object.entries(catQty).map(([name, quantity]) => ({ name, quantity })),
      paymentTypes: Object.entries(byType).map(([name, count]) => ({ name, count })),
    });
  }

  return ok(res, {
    days,
    branches: Object.values(branch).sort((a, b2) => a.name.localeCompare(b2.name)),
    daily: Object.values(daily),
    shops: Object.entries(byShop).map(([name, revenue]) => ({ name, revenue })),
    topProducts: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    categories: Object.entries(byCategory).map(([name, revenue]) => ({ name, revenue })),
    paymentTypes: Object.entries(byType).map(([name, count]) => ({ name, count })),
  });
};

// Is a product available in the other branches? (yes/no only, nobody can sell from another branch)
exports.availability = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return ok(res, []);
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const products = await mongoose.model('Product').find({ removed: false, enabled: true, $or: [{ name: rx }, { barcode: q }, { sku: rx }] }).limit(20).lean();
  const shops = await Shop.find({ removed: false }).lean();
  const stock = await StockLevel.find({ removed: false, product: { $in: products.map((p) => p._id) } }).lean();
  const mine = req.admin.role === 'employee' ? String(req.admin.shop) : null;
  const rows = products.map((p) => ({
    product: { _id: p._id, name: p.name, barcode: p.barcode, category: p.category },
    branches: shops.map((sh) => {
      const row = stock.find((r) => String(r.product) === String(p._id) && String(r.shop) === String(sh._id));
      const qty = row ? row.quantity : 0;
      return {
        shopId: sh._id,
        shopName: sh.name,
        isMine: String(sh._id) === mine,
        available: qty > 0,
        ...(req.admin.role === 'owner' ? { quantity: qty } : {}),
      };
    }),
  }));
  return ok(res, rows);
};

// Owner: how many discounts / coupons were given, per branch, seller and coupon code.
exports.concessions = async (req, res) => {
  const from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : dayRange()[0];
  const to = req.query.to ? new Date(`${req.query.to}T00:00:00`) : dayRange()[0];
  to.setDate(to.getDate() + 1);
  const match = { removed: false, status: 'completed', date: { $gte: from, $lt: to }, ...shopMatch(req) };
  const sales = await Sale.find({ ...match, $or: [{ discountAmount: { $gt: 0 } }, { couponAmount: { $gt: 0 } }] }).lean();
  const shops = await Shop.find({ removed: false }).lean();
  const sellers = await Admin.find({ _id: { $in: sales.map((x) => x.soldBy) } }).lean();
  const shopName = new Map(shops.map((x) => [String(x._id), x.name]));
  const sellerName = new Map(sellers.map((x) => [String(x._id), x.name]));
  const blank = () => ({ discountCount: 0, discountAmount: 0, couponCount: 0, couponAmount: 0 });
  const add = (row, x) => {
    if (x.discountAmount > 0) { row.discountCount += 1; row.discountAmount = S.money(currency(row.discountAmount).add(x.discountAmount)); }
    if (x.couponAmount > 0) { row.couponCount += 1; row.couponAmount = S.money(currency(row.couponAmount).add(x.couponAmount)); }
  };
  const byShop = {}; const bySeller = {}; const byCoupon = {};
  for (const x of sales) {
    add((byShop[x.shop] = byShop[x.shop] || { name: shopName.get(String(x.shop)), ...blank() }), x);
    add((bySeller[x.soldBy] = bySeller[x.soldBy] || { name: sellerName.get(String(x.soldBy)), shopName: shopName.get(String(x.shop)), ...blank() }), x);
    if (x.couponCode) {
      const c = (byCoupon[x.couponCode] = byCoupon[x.couponCode] || { code: x.couponCode, uses: 0, amount: 0 });
      c.uses += 1;
      c.amount = S.money(currency(c.amount).add(x.couponAmount));
    }
  }
  const totals = Object.values(byShop).reduce((t, r) => ({
    discountCount: t.discountCount + r.discountCount, discountAmount: S.money(currency(t.discountAmount).add(r.discountAmount)),
    couponCount: t.couponCount + r.couponCount, couponAmount: S.money(currency(t.couponAmount).add(r.couponAmount)),
  }), blank());
  return ok(res, { totals, shops: Object.values(byShop), sellers: Object.values(bySeller), coupons: Object.values(byCoupon) });
};
