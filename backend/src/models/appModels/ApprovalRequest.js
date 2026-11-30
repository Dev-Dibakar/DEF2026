const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  type: { type: String, enum: ['discount', 'return', 'exchange'], required: true },
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop', required: true, autopopulate: true },
  requestedBy: { type: mongoose.Schema.ObjectId, ref: 'Admin', required: true, autopopulate: true },
  sale: { type: mongoose.Schema.ObjectId, ref: 'Sale', autopopulate: true },
  saleReturn: { type: mongoose.Schema.ObjectId, ref: 'SaleReturn' },
  summary: String,
  requestedDiscountPercent: Number,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  decidedBy: { type: mongoose.Schema.ObjectId, ref: 'Admin' },
  decisionNote: String,
  decidedAt: Date,
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});
schema.plugin(require('mongoose-autopopulate'));

module.exports = mongoose.model('ApprovalRequest', schema);
