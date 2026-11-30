const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },
  name: { type: String, required: true },
  months: { type: Number, required: true, min: 1 },
  interestRate: { type: Number, default: 0, min: 0 }, // flat % on the financed amount
  minDownPaymentPercent: { type: Number, default: 0, min: 0, max: 100 },
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});

module.exports = mongoose.model('EmiPlan', schema);
