import { Routes, Route, Navigate } from 'react-router-dom';

import Login, { LoginChooser } from '@/pages/Login';
import NotFound from '@/pages/NotFound';

import ForgetPassword from '@/pages/ForgetPassword';
import ResetPassword from '@/pages/ResetPassword';

import { useDispatch } from 'react-redux';

export default function AuthRouter() {
  const dispatch = useDispatch();

  return (
    <Routes>
      <Route element={<LoginChooser />} path="/" />
      <Route element={<LoginChooser />} path="/login" />
      <Route element={<Login portal="owner" />} path="/login/owner" />
      <Route element={<Login portal="employee" />} path="/login/employee" />
      <Route element={<Navigate to="/login" replace />} path="/logout" />
      <Route element={<ForgetPassword />} path="/forgetpassword" />
      <Route element={<ResetPassword />} path="/resetpassword/:userId/:resetToken" />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
