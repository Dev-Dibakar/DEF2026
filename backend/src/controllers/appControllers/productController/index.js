const mongoose = require('mongoose');
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const S = require('@/services/saleService');

const methods = createCRUDController('Product');
const Product = mongoose.model('Product');

const baseCreate = methods.create;
const baseUpdate = methods.update;

// EAN-13 with the in-store prefix 200 so generated codes never clash with manufacturer codes.
const ean13 = () => {
  const body = '200' + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
  const sum = body.split('').reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
};

const uniqueBarcode = async (wanted, ignoreId) => {
  if (wanted) {
    const clash = await Product.findOne({ barcode: wanted, removed: false, _id: { $ne: ignoreId } });
    if (clash) throw new S.HttpError(409, `Barcode already used by ${clash.name}.`);
    return wanted;
  }
  for (let i = 0; i < 10; i++) {
    const code = ean13();
    if (!(await Product.exists({ barcode: code }))) return code;
  }
  throw new S.HttpError(500, 'Could not generate a barcode, try again.');
};

// Employee may add products only if the owner granted it. Price is set here
// once; after that, only the owner can change a price.
methods.create = S.safe(async (req, res) => {
  const admin = req.admin;
  if (admin.role === 'employee' && !(admin.permissions && admin.permissions.addProduct))
    throw new S.HttpError(403, 'You are not allowed to add products.');
  if (!(Number(req.body.price) >= 0)) throw new S.HttpError(400, 'A valid price is required.');
  req.body.createdBy = admin._id;

  const initialStock = Number(req.body.initialStock || 0);
  const shop = admin.role === 'employee' ? admin.shop : req.body.shop;
  delete req.body.initialStock;
  delete req.body.shop;

  req.body.barcode = await uniqueBarcode(String(req.body.barcode || '').trim());
  const product = await Product.create({ ...req.body, removed: false });
  if (initialStock > 0 && shop) await S.addStock(shop, product._id, initialStock);
  return res.status(200).json({ success: true, result: product, message: 'Product created.' });
});

methods.update = S.safe(async (req, res) => {
  const admin = req.admin;
  if (admin.role === 'employee') {
    if (!(admin.permissions && admin.permissions.editProduct))
      throw new S.HttpError(403, 'You are not allowed to edit products.');
    if (req.body.price !== undefined)
      throw new S.HttpError(403, 'Only the owner can change prices.');
    delete req.body.enabled;
  }
  delete req.body.createdBy;
  if (req.body.barcode !== undefined)
    req.body.barcode = await uniqueBarcode(String(req.body.barcode).trim(), req.params.id);
  req.body.updated = new Date();
  return baseUpdate(req, res);
});

methods.delete = S.safe(async (req, res) => {
  if (req.admin.role !== 'owner') throw new S.HttpError(403, 'Only the owner can delete records.');
  const result = await Product.findOneAndUpdate({ _id: req.params.id }, { removed: true }, { new: true });
  if (!result) throw new S.HttpError(404, 'No document found');
  return res.status(200).json({ success: true, result, message: 'Deleted' });
});

// An employee only ever sees products that are in stock at their own branch.
const StockLevel = mongoose.model('StockLevel');
const onlyMyStock = (fn) => async (req, res) => {
  if (req.admin.role === 'employee') {
    req.allowedProductIds = await StockLevel.find({
      shop: req.admin.shop,
      removed: false,
      quantity: { $gt: 0 },
    }).distinct('product');
  }
  return fn(req, res);
};
for (const m of ['read', 'list', 'listAll', 'search', 'filter', 'update']) methods[m] = onlyMyStock(methods[m]);

module.exports = methods;
