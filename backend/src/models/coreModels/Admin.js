const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const adminSchema = new Schema({
  removed: { type: Boolean, default: false },
  enabled: { type: Boolean, default: false },

  email: { type: String, lowercase: true, trim: true, required: true },
  name: { type: String, required: true },
  surname: { type: String },
  photo: { type: String, trim: true },
  phone: { type: String },
  created: { type: Date, default: Date.now },
  role: { type: String, default: 'owner', enum: ['owner', 'employee'] },

  // Employee-only fields (ignored for the owner)
  shop: { type: mongoose.Schema.ObjectId, ref: 'Shop' },
  discountLimit: { type: Number, default: 0, min: 0, max: 100 }, // % off the subtotal usable without approval
  couponLimit: { type: Number, default: 0, min: 0, max: 100 }, // coupon worth (as % of subtotal) usable without approval
  permissions: {
    addProduct: { type: Boolean, default: true },
    editProduct: { type: Boolean, default: false },
  },
});

module.exports = mongoose.model('Admin', adminSchema);
