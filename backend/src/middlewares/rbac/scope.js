// Shop scoping helper.
// Employees are always locked to their own shop. The owner sees every shop,
// and may narrow to one shop with ?shop=<id>.
const scopeFilter = (Model, req) => {
  if (Model.modelName === 'Product' && req.admin && req.admin.role === 'employee')
    return { $and: [{ _id: { $in: req.allowedProductIds || [] } }] };
  if (Model.modelName === 'Shop' && req.admin && req.admin.role === 'employee')
    return { $and: [{ _id: req.admin.shop }] }; // $and so it combines with the requested :id instead of replacing it
  if (!Model.schema.path('shop')) return {};
  const admin = req.admin;
  if (admin && admin.role === 'employee') return { shop: admin.shop };
  if (req.query && req.query.shop) return { shop: req.query.shop };
  return {};
};

// For writes: employees can never choose a shop.
const forceShopOnBody = (Model, req) => {
  if (!Model.schema.path('shop')) return;
  if (req.admin && req.admin.role === 'employee') req.body.shop = req.admin.shop;
};

module.exports = { scopeFilter, forceShopOnBody };
