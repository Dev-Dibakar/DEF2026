import { tr } from '@/locale/i18n';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input } from 'antd';
import { ArrowLeftOutlined, CheckCircleFilled, LockOutlined, MailOutlined, ShopOutlined, TeamOutlined, CrownOutlined } from '@ant-design/icons';

import { login } from '@/redux/auth/actions';
import { selectAuth } from '@/redux/auth/selectors';
import PrefsSwitcher from '@/shop/PrefsSwitcher';

const Brand = () => (
  <div className="auth-brand">
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative', zIndex: 1 }}>
      <span className="brand-mark" style={{ background: 'rgba(255,255,255,.18)', boxShadow: 'none' }}><ShopOutlined /></span>
      <b style={{ fontSize: 18 }}>{tr('Dhaka Electric & Furniture')}</b>
    </div>
    <div style={{ position: 'relative', zIndex: 1 }}>
      <h1>{tr("Run all your shops from one place.")}</h1>
      <p>{tr("Sales, stock, EMI and cash collection for every branch, with owner approvals built in.")}</p>
      <ul>
        {['Barcode-ready point of sale', 'Per-shop stock and daily cash', 'Discount and return approvals', 'EMI with automatic schedules'].map((t) => (
          <li key={t}><CheckCircleFilled /> {t}</li>
        ))}
      </ul>
    </div>
    <small style={{ opacity: 0.6, position: 'relative', zIndex: 1 }}>© {tr('Dhaka Electric & Furniture')}</small>
  </div>
);

// /login  -> choose a portal
export function LoginChooser() {
  const navigate = useNavigate();
  return (
    <div className="auth-shell">
      <Brand />
      <div className="auth-panel">
        <PrefsSwitcher style={{ position: 'absolute', top: 16, right: 20 }} />
        <div className="auth-card">
          <h2>{tr("Welcome back")}</h2>
          <div className="sub">{tr("Choose how you want to sign in.")}</div>
          <div className="portal-card" onClick={() => navigate('/login/owner')}>
            <span className="ic" style={{ background: '#eef2ff', color: '#4f46e5' }}><CrownOutlined /></span>
            <div><b>{tr("Owner login")}</b><span className="d">{tr("Manage all shops, staff, prices and approvals")}</span></div>
          </div>
          <div className="portal-card" onClick={() => navigate('/login/employee')}>
            <span className="ic" style={{ background: '#ecfeff', color: '#0891b2' }}><TeamOutlined /></span>
            <div><b>{tr("Employee login")}</b><span className="d">{tr("Sell and manage stock in your assigned shop")}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// /login/owner and /login/employee
export default function LoginPage({ portal = 'owner' }) {
  const { isLoading, isSuccess } = useSelector(selectAuth);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isOwner = portal === 'owner';

  useEffect(() => {
    if (isSuccess) navigate('/');
  }, [isSuccess]);

  return (
    <div className="auth-shell">
      <Brand />
      <div className="auth-panel">
        <PrefsSwitcher style={{ position: 'absolute', top: 16, right: 20 }} />
        <div className="auth-card">
          <Link to="/login" style={{ color: '#64748b' }}><ArrowLeftOutlined />{tr("Back")}</Link>
          <h2 style={{ marginTop: 16 }}>{isOwner ? 'Owner login' : 'Employee login'}</h2>
          <div className="sub">
            {isOwner ? 'Sign in with the owner account.' : 'Sign in with the account the owner created for you. You will only see your own shop.'}
          </div>
          <Form layout="vertical" onFinish={(v) => dispatch(login({ loginData: { email: v.email, password: v.password, remember: true, portal } }))}>
            <Form.Item label={tr("Email")} name="email" rules={[{ required: true, type: 'email' }]}>
              <Input size="large" prefix={<MailOutlined />} placeholder={isOwner ? 'owner@example.com' : 'you@example.com'} autoComplete="username" />
            </Form.Item>
            <Form.Item label={tr("Password")} name="password" rules={[{ required: true }]}>
              <Input.Password size="large" prefix={<LockOutlined />} placeholder={tr("Password")} autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={isLoading}>{tr("Sign in")}</Button>
          </Form>
          {!isOwner && <Alert style={{ marginTop: 20 }} type="info" showIcon message={tr("Forgot your password? Ask the owner to reset it from the Employees page.")} />}
          {isOwner && <div style={{ marginTop: 16 }}><Link to="/forgetpassword">{tr('Forgot password?')}</Link></div>}
          <div style={{ marginTop: 24, color: '#64748b' }}>
            {isOwner ? <>{tr('Are you an employee?')} <Link to="/login/employee">{tr("Employee login")}</Link></> : <>{tr('Are you the owner?')} <Link to="/login/owner">{tr("Owner login")}</Link></>}
          </div>
        </div>
      </div>
    </div>
  );
}
