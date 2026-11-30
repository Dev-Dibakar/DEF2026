import { lazy } from 'react';
import { Navigate } from 'react-router-dom';

const Logout = lazy(() => import('@/pages/Logout.jsx'));
const NotFound = lazy(() => import('@/pages/NotFound.jsx'));
const Customer = lazy(() => import('@/pages/Customer'));
const Settings = lazy(() => import('@/pages/Settings/Settings'));
const Profile = lazy(() => import('@/pages/Profile'));

const Dashboard = lazy(() => import('@/shop/pages/Dashboard'));
const Sales = lazy(() => import('@/shop/pages/Sales'));
const NewSale = lazy(() => import('@/shop/pages/NewSale'));
const SaleDetail = lazy(() => import('@/shop/pages/SaleDetail'));
const SaleSlip = lazy(() => import('@/shop/pages/SaleSlip'));
const Products = lazy(() => import('@/shop/pages/Products'));
const Stock = lazy(() => import('@/shop/pages/Stock'));
const Approvals = lazy(() => import('@/shop/pages/Approvals'));
const Reports = lazy(() => import('@/shop/pages/Reports'));
const Shops = lazy(() => import('@/shop/pages/Shops'));
const Employees = lazy(() => import('@/shop/pages/Employees'));
const EmiPlans = lazy(() => import('@/shop/pages/EmiPlans'));
const Coupons = lazy(() => import('@/shop/pages/Coupons'));

// ownerOnly routes are not mounted for employees (the API enforces it as well)
const common = [
  { path: '/login', element: <Navigate to="/" replace /> },
  { path: '/login/*', element: <Navigate to="/" replace /> },
  { path: '/logout', element: <Logout /> },
  { path: '/', element: <Dashboard /> },
  { path: '/sale', element: <Sales /> },
  { path: '/sale/create', element: <NewSale /> },
  { path: '/sale/read/:id', element: <SaleDetail /> },
  { path: '/sale/slip/:id', element: <SaleSlip /> },
  { path: '/customer', element: <Customer /> },
  { path: '/product', element: <Products /> },
  { path: '/stock', element: <Stock /> },
  { path: '/approvals', element: <Approvals /> },
  { path: '/reports', element: <Reports /> },
  { path: '/profile', element: <Profile /> },
];

const ownerOnly = [
  { path: '/shops', element: <Shops /> },
  { path: '/employees', element: <Employees /> },
  { path: '/emi-plans', element: <EmiPlans /> },
  { path: '/coupons', element: <Coupons /> },
  { path: '/settings', element: <Settings /> },
  { path: '/settings/edit/:settingsKey', element: <Settings /> },
];

export const getRoutes = (role) => ({
  default: [...common, ...(role === 'owner' ? ownerOnly : []), { path: '*', element: <NotFound /> }],
});

export default getRoutes('owner');
