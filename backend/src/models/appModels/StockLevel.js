const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop', required: true, autopopulate: true },
  product: { type: mongoose.Schema.ObjectId, ref: 'Product', required: true, autopopulate: true },
  quantity: { type: Number, default: 0, min: 0 },
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});
schema.index({ shop: 1, product: 1 }, { unique: true });
schema.plugin(require('mongoose-autopopulate'));

module.exports = mongoose.model('StockLevel', schema);
