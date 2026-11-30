import { tr } from '@/locale/i18n';
import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Button, Drawer, Layout, Menu } from 'antd';
import {
  AuditOutlined,
  BarChartOutlined,
  ContainerOutlined,
  CreditCardOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  InboxOutlined,
  MenuOutlined,
  PercentageOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  TagsOutlined,
  TeamOutlined,
} from '@ant-design/icons';

import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { useAppContext } from '@/context/appContext';
import useResponsive from '@/hooks/useResponsive';

const { Sider } = Layout;

const useMenuItems = () => {
  const me = useSelector(selectCurrentAdmin) || {};
  const isOwner = me.role === 'owner';
  const link = (key, path, label, icon) => ({ key, path, icon, label: <Link to={path}>{tr(label)}</Link> });
  const items = [
    link('dashboard', '/', 'Dashboard', <DashboardOutlined />),
    link('sale/create', '/sale/create', 'New sale', <ShoppingCartOutlined />),
    link('sale', '/sale', 'Sales', <ContainerOutlined />),
    link('customer', '/customer', 'Customers', <CustomerServiceOutlined />),
    link('product', '/product', 'Products', <TagsOutlined />),
    link('stock', '/stock', 'Stock', <InboxOutlined />),
    link('approvals', '/approvals', isOwner ? 'Approvals' : 'My requests', <AuditOutlined />),
    link('reports', '/reports', 'Reports', <BarChartOutlined />),
    ...(isOwner
      ? [
          { type: 'divider' },
          link('shops', '/shops', 'Shops', <ShopOutlined />),
          link('employees', '/employees', 'Employees', <TeamOutlined />),
          link('emi-plans', '/emi-plans', 'EMI plans', <CreditCardOutlined />),
          link('coupons', '/coupons', 'Coupons', <PercentageOutlined />),
          link('settings', '/settings', 'Settings', <SettingOutlined />),
        ]
      : []),
  ];
  return { items, me };
};

function SidebarBody({ collapsed }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { items, me } = useMenuItems();

  // longest matching menu path wins, so /sale/read/1 highlights "Sales" and /sale/create highlights "New sale"
  const selected = useMemo(() => {
    const p = location.pathname;
    if (p === '/') return 'dashboard';
    const hit = items
      .filter((i) => i.path && i.path !== '/' && (p === i.path || p.startsWith(i.path + '/')))
      .sort((a, b) => b.path.length - a.path.length)[0];
    return hit ? hit.key : '';
  }, [location.pathname, items]);

  return (
    <>
      <div className="brand" onClick={() => navigate('/')}>
        <span className="brand-mark"><ShopOutlined /></span>
        {!collapsed && (
          <span className="brand-text">
            <b>{tr("Dhaka Electric")}</b>
            <small>{tr('& Furniture')}</small>
          </span>
        )}
      </div>
      <Menu mode="inline" items={items.map(({ path, ...rest }) => rest)} selectedKeys={[selected]} />
      {!collapsed && <div className="nav-footer">{tr('Signed in as')} {me.role === 'owner' ? tr('Owner') : tr('Employee')}</div>}
    </>
  );
}

// Desktop: collapsible sider, toggled from the header button (or the trigger state in app context).
export default function Navigation() {
  const { isMobile } = useResponsive();
  const { state } = useAppContext();
  if (isMobile) return null;
  const collapsed = state.isNavMenuClose;
  return (
    <Sider className="navigation" width={252} collapsedWidth={76} collapsible trigger={null} collapsed={collapsed} theme="light">
      <SidebarBody collapsed={collapsed} />
    </Sider>
  );
}

// Mobile: hamburger (rendered inside the header) that opens a drawer.
export function MobileMenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="text" className="toggle-btn" icon={<MenuOutlined />} onClick={() => setOpen(true)} />
      <Drawer width={270} placement="left" closable={false} onClose={() => setOpen(false)} open={open} styles={{ body: { padding: 0 } }}>
        <div onClick={() => setOpen(false)}>
          <SidebarBody collapsed={false} />
        </div>
      </Drawer>
    </>
  );
}
