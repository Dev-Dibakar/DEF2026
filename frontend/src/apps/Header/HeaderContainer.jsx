import { tr } from '@/locale/i18n';
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Avatar, Button, Dropdown, Layout, Tooltip } from 'antd';
import { LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, ShopOutlined, ToolOutlined, UserOutlined } from '@ant-design/icons';

import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { FILE_BASE_URL } from '@/config/serverApiConfig';
import { useAppContext } from '@/context/appContext';
import useResponsive from '@/hooks/useResponsive';
import { api } from '@/shop/api';
import PrefsSwitcher from '@/shop/PrefsSwitcher';
import { MobileMenuButton } from '@/apps/Navigation/NavigationContainer';

const { Header } = Layout;

export default function HeaderContent() {
  const me = useSelector(selectCurrentAdmin) || {};
  const { isMobile } = useResponsive();
  const { state, appContextAction } = useAppContext();
  const [shopName, setShopName] = useState('');

  // An employee only ever sees the shop they were assigned to.
  useEffect(() => {
    if (me.role !== 'employee' || !me.shop) return;
    (async () => {
      const r = await api('get', `/shop/read/${me.shop}`, { silent: true });
      setShopName((r && r.result && r.result.name) || '');
    })();
  }, [me.role, me.shop]);

  const items = [
    {
      key: 'who',
      disabled: true,
      label: (
        <div style={{ cursor: 'default', color: '#0f172a' }}>
          <b>{me.name} {me.surname}</b>
          <div style={{ fontSize: 12, color: '#64748b' }}>{me.email}</div>
        </div>
      ),
    },
    { type: 'divider' },
    { key: 'profile', icon: <UserOutlined />, label:<Link to="/profile">{tr("My profile")}</Link> },
    ...(me.role === 'owner' ? [{ key: 'settings', icon: <ToolOutlined />, label:<Link to="/settings">{tr("App settings")}</Link> }] : []),
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, danger: true, label:<Link to="/logout">{tr("Log out")}</Link> },
  ];

  const collapsed = state.isNavMenuClose;

  return (
    <Header className="topbar">
      {isMobile ? (
        <MobileMenuButton />
      ) : (
        <Tooltip title={collapsed ? 'Show menu' : 'Hide menu'}>
          <Button type="text" className="toggle-btn" onClick={() => appContextAction.navMenu.collapse()} icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} />
        </Tooltip>
      )}

      <span className="shop-chip">
        <ShopOutlined />
        {me.role === 'owner' ? tr('All shops') : shopName || tr('Your shop')}
      </span>

      <div className="spacer" />

      <PrefsSwitcher />

      <Dropdown menu={{ items }} trigger={['click']} placement="bottomRight">
        <div className="user-chip">
          <Avatar src={me.photo ? FILE_BASE_URL + me.photo : undefined} style={{ background: '#4f46e5' }}>
            {me.name && me.name.charAt(0).toUpperCase()}
          </Avatar>
          {!isMobile && (
            <div className="who">
              <b>{me.name}</b>
              <small>{tr(me.role)}</small>
            </div>
          )}
        </div>
      </Dropdown>
    </Header>
  );
}
