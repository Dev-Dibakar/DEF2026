// Central access policy. Owner may do everything.
// Employees may only call the entity/action pairs listed here.
// Anything not listed is denied (default deny), including legacy invoice/quote/payment.
const READ = ['read', 'list', 'listAll', 'search', 'filter', 'summary'];

const employeePolicy = {
  client: [...READ, 'create', 'update'],
  product: [...READ, 'create', 'update'], // fine-grained checks in productController
  shop: ['read', 'list', 'listAll'],
  stocklevel: [...READ],
  emiplan: ['read', 'list', 'listAll'],
  sale: [...READ, 'create', 'summary'],
  salepayment: [...READ, 'create'],
  salereturn: [...READ, 'create'],
  approvalrequest: [...READ],
};

const canAccess = (admin, entity, action) => {
  if (!admin) return false;
  if (admin.role === 'owner') return true;
  const allowed = employeePolicy[entity];
  return !!allowed && allowed.includes(action);
};

const requireOwner = (req, res, next) => {
  if (req.admin && req.admin.role === 'owner') return next();
  return res.status(403).json({
    success: false,
    result: null,
    message: 'Only the owner can do this.',
  });
};

// Express middleware for generated /:entity/:action routes
const entityGuard = (req, res, next) => {
  const [, entity, action] = req.path.split('/');
  if (canAccess(req.admin, entity, action)) return next();
  return res.status(403).json({
    success: false,
    result: null,
    message: 'You do not have permission to do this.',
  });
};

module.exports = { canAccess, requireOwner, entityGuard };
