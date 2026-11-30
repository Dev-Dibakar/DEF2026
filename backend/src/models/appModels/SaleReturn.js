const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  sale: { type: mongoose.Schema.ObjectId, ref: 'Sale', required: true, autopopulate: true },
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop', required: true, autopopulate: true },
  type: { type: String, enum: ['return', 'exchange'], default: 'return' },
  items: [
    {
      product: { type: mongoose.Schema.ObjectId, ref: 'Product' },
      name: String,
      quantity: { type: Number, required: true, min: 1 },
      unitPrice: Number,
    },
  ],
  reason: String,
  refundAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  requestedBy: { type: mongoose.Schema.ObjectId, ref: 'Admin', required: true },
  decidedBy: { type: mongoose.Schema.ObjectId, ref: 'Admin' },
  decisionNote: String,
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});
schema.plugin(require('mongoose-autopopulate'));

module.exports = mongoose.model('SaleReturn', schema);
