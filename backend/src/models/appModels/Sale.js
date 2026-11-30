const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: true },

  number: { type: Number, required: true },
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop', required: true, autopopulate: true },
  soldBy: { type: mongoose.Schema.ObjectId, ref: 'Admin', required: true, autopopulate: true },
  client: { type: mongoose.Schema.ObjectId, ref: 'Client', autopopulate: true },
  date: { type: Date, default: Date.now },

  items: [
    {
      product: { type: mongoose.Schema.ObjectId, ref: 'Product' },
      name: String,
      quantity: { type: Number, required: true, min: 1 },
      price: { type: Number, required: true },
      total: { type: Number, required: true },
      returnedQty: { type: Number, default: 0 },
    },
  ],

  subTotal: { type: Number, default: 0 },
  discountPercent: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  couponCode: String,
  couponAmount: { type: Number, default: 0 },
  total: { type: Number, default: 0 }, // after discounts, before EMI interest

  initialPayment: { type: Number, default: 0 }, // cash received now (or EMI down payment)
  paymentType: { type: String, enum: ['cash', 'emi'], default: 'cash' },
  emi: {
    plan: { type: mongoose.Schema.ObjectId, ref: 'EmiPlan' },
    planName: String,
    months: Number,
    interestRate: Number,
    downPayment: Number,
    interestAmount: Number,
    installments: [
      {
        no: Number,
        dueDate: Date,
        amount: Number,
        paid: { type: Number, default: 0 },
      },
    ],
  },

  grandTotal: { type: Number, default: 0 }, // total + EMI interest
  paid: { type: Number, default: 0 },
  due: { type: Number, default: 0 },
  refunded: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['unpaid', 'partially', 'paid'], default: 'unpaid' },

  status: {
    type: String,
    enum: ['awaiting_approval', 'completed', 'rejected', 'returned'],
    default: 'completed',
  },
  notes: String,
  created: { type: Date, default: Date.now },
  updated: { type: Date, default: Date.now },
});
schema.plugin(require('mongoose-autopopulate'));

module.exports = mongoose.model('Sale', schema);
