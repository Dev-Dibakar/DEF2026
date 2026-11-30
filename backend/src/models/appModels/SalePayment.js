const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  sale: { type: mongoose.Schema.ObjectId, ref: 'Sale', required: true },
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop', required: true, autopopulate: true },
  receivedBy: { type: mongoose.Schema.ObjectId, ref: 'Admin', required: true, autopopulate: true },
  kind: { type: String, enum: ['sale', 'down', 'due', 'emi', 'refund'], default: 'sale' },
  amount: { type: Number, required: true }, // negative for refunds
  date: { type: Date, default: Date.now },
  note: String,
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});
schema.plugin(require('mongoose-autopopulate'));

module.exports = mongoose.model('SalePayment', schema);
