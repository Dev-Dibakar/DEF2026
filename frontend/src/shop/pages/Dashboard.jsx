import { tr } from '@/locale/i18n';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Col, Empty, Progress, Row, Segmented, Space, Table } from 'antd';
import { AlertOutlined, AuditOutlined, InboxOutlined, LineChartOutlined, ShoppingCartOutlined, TagsOutlined, WalletOutlined } from '@ant-design/icons';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import { useTheme } from '@/locale/i18n';
import { api, fmt } from '../api';
import { useMe } from '../hooks';

const COLORS = ['#4f46e5', '#06b6d4', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];
const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}k` : n);

function Stat({ icon, color, bg, label, value }) {
  return (
    <Card className="stat-card" variant="borderless">
      <span className="stat-icon" style={{ color, background: bg }}>{icon}</span>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </Card>
  );
}

const ChartCard = ({ title, children, empty, extra }) => (
  <Card title={title} extra={extra} style={{ height: '100%' }}>
    {empty ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={tr("No sales in this period")} style={{ padding: '48px 0' }} /> : children}
  </Card>
);

export default function Dashboard() {
  const me = useMe();
  const dark = useTheme() === 'dark';
  const grid = dark ? '#232b45' : '#eef1f6';
  const tipStyle = { borderRadius: 12, border: `1px solid ${grid}`, background: dark ? '#1a2140' : '#fff', color: dark ? '#e5e7eb' : '#0f172a' };
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState(null);
  const [ov, setOv] = useState(null);

  useEffect(() => { (async () => { const r = await api('get', '/report/dashboard'); setStats(r && r.result); })(); }, []);
  useEffect(() => { (async () => { const r = await api('get', '/report/overview', { params: { days } }); setOv(r && r.result); })(); }, [days]);

  const daily = ((ov && ov.daily) || []).map((d) => ({ ...d, label: dayjs(d.date).format(days > 14 ? 'D MMM' : 'ddd D') }));
  const hasSales = daily.some((d) => d.sales > 0);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const axis = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: '#64748b' } };
  const branches = (ov && ov.branches) || [];
  const catKey = me.isOwner ? 'revenue' : 'quantity';
  const topKey = me.isOwner ? 'revenue' : 'quantity';
  const maxRev = Math.max(1, ...branches.map((b) => b.revenue));

  return (
    <div style={{ padding: 16 }}>
      <div className="hello">
        <div>
          <h2 style={{ margin: 0 }}>{tr(greeting)}, {me.name}</h2>
          <p>{me.isOwner ? 'Here is how all your shops are doing.' : 'Here is how your shop is doing.'}</p>
        </div>
        <Space wrap>
          <Segmented value={days} onChange={setDays} options={[{ label: tr("7 days"), value: 7 }, { label: tr("14 days"), value: 14 }, { label: tr("30 days"), value: 30 }]} />
          <Link to="/sale/create"><Button type="primary" icon={<ShoppingCartOutlined />}>{tr("New sale")}</Button></Link>
        </Space>
      </div>

      {me.isOwner && stats && stats.pendingApprovals > 0 && (
        <Alert style={{ marginBottom: 16, borderRadius: 12 }} type="warning" showIcon message={`${stats.pendingApprovals} ${tr('request(s) waiting for your approval')}`} action={<Link to="/approvals"><Button size="small" type="primary">{tr("Review")}</Button></Link>} />
      )}

      {/* money figures are for the owner only */}
      <Row gutter={[16, 16]}>
        <Col xs={12} xl={6}><Stat icon={<ShoppingCartOutlined />} color="#4f46e5" bg="#eef2ff" label={tr("Sales today")} value={stats ? stats.salesToday : '—'} /></Col>
        {me.isOwner ? (
          <>
            <Col xs={12} xl={6}><Stat icon={<LineChartOutlined />} color="#0891b2" bg="#ecfeff" label={tr("Revenue today")} value={stats ? fmt(stats.revenueToday) : '—'} /></Col>
            <Col xs={12} xl={6}><Stat icon={<WalletOutlined />} color="#059669" bg="#ecfdf5" label={tr("Cash collected today")} value={stats ? fmt(stats.cashToday) : '—'} /></Col>
          </>
        ) : (
          <Col xs={12} xl={6}><Stat icon={<TagsOutlined />} color="#0891b2" bg="#ecfeff" label={tr("Items sold today")} value={stats ? stats.itemsToday : '—'} /></Col>
        )}
        <Col xs={12} xl={6}><Stat icon={<AlertOutlined />} color="#d97706" bg="#fffbeb" label={tr("Low stock items")} value={stats ? stats.lowStock : '—'} /></Col>
        {!me.isOwner && <Col xs={12} xl={6}><Stat icon={<AuditOutlined />} color="#7c3aed" bg="#f5f3ff" label={tr("My pending requests")} value={stats ? stats.pendingApprovals : '—'} /></Col>}
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} xl={16}>
          {me.isOwner ? (
            <ChartCard title={`${tr('Revenue vs cash collected')} — ${tr('last')} ${days} ${tr('days')}`} empty={ov && !hasSales}>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={daily} margin={{ left: -10, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} /><stop offset="95%" stopColor="#4f46e5" stopOpacity={0} /></linearGradient>
                    <linearGradient id="gCash" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="95%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                  <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                  <YAxis {...axis} tickFormatter={compact} />
                  <Tooltip formatter={(v) => fmt(v)} contentStyle={tipStyle} />
                  <Legend iconType="circle" />
                  <Area type="monotone" dataKey="revenue" name={tr("Revenue")} stroke="#4f46e5" strokeWidth={2.5} fill="url(#gRev)" />
                  <Area type="monotone" dataKey="cash" name={tr("Cash collected")} stroke="#10b981" strokeWidth={2.5} fill="url(#gCash)" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          ) : (
            <ChartCard title={`${tr('Items sold')} — ${tr('last')} ${days} ${tr('days')}`} empty={ov && !hasSales}>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={daily} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs><linearGradient id="gItems" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} /><stop offset="95%" stopColor="#4f46e5" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
                  <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
                  <YAxis {...axis} allowDecimals={false} />
                  <Tooltip contentStyle={tipStyle} />
                  <Legend iconType="circle" />
                  <Area type="monotone" dataKey="items" name={tr("Items sold")} stroke="#4f46e5" strokeWidth={2.5} fill="url(#gItems)" />
                  <Area type="monotone" dataKey="sales" name={tr("Sales")} stroke="#06b6d4" strokeWidth={2.5} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          )}
        </Col>
        <Col xs={24} xl={8}>
          <ChartCard title={me.isOwner ? 'Sales by category' : 'Items sold by category'} empty={ov && ov.categories.length === 0}>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={((ov && ov.categories) || []).map((c) => ({ ...c, name: tr(c.name) }))} dataKey={catKey} nameKey="name" innerRadius={62} outerRadius={100} paddingAngle={3} stroke="none">
                  {((ov && ov.categories) || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => (me.isOwner ? fmt(v) : v)} contentStyle={tipStyle} />
                <Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </Col>

        <Col xs={24} xl={me.isOwner ? 12 : 16}>
          <ChartCard title={me.isOwner ? 'Top products by revenue' : 'Best selling products'} empty={ov && ov.topProducts.length === 0}>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={(ov && ov.topProducts) || []} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={grid} horizontal={false} />
                <XAxis type="number" {...axis} tickFormatter={me.isOwner ? compact : undefined} allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={110} {...axis} />
                <Tooltip formatter={(v, n, p) => (me.isOwner ? [fmt(v), `${p.payload.quantity} ${tr('sold')}`] : [v, tr('Sold')])} contentStyle={tipStyle} />
                <Bar dataKey={topKey} radius={[0, 8, 8, 0]} fill="#4f46e5" barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </Col>
        <Col xs={24} xl={me.isOwner ? 12 : 8}>
          <ChartCard title={tr("Cash vs EMI sales")} empty={ov && ov.paymentTypes.every((p) => !p.count)}>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={((ov && ov.paymentTypes) || []).map((c) => ({ ...c, name: tr(c.name) }))} dataKey="count" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3} stroke="none">
                  {((ov && ov.paymentTypes) || []).map((_, i) => <Cell key={i} fill={COLORS[(i + 1) % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tipStyle} /><Legend iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </Col>
      </Row>

      {me.isOwner && (
        <Card title={tr("Branch overview")} style={{ marginTop: 16 }} extra={`${tr('Last')} ${days} ${tr('days')}`}>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            {branches.map((b, i) => (
              <Col xs={24} md={8} key={b.shopId}>
                <Card size="small" style={{ borderTop: `3px solid ${COLORS[i % COLORS.length]}` }}>
                  <b style={{ fontSize: 16 }}>{b.name}</b>
                  <div className="stat-label" style={{ marginTop: 8 }}>{tr("Revenue")}</div>
                  <div className="stat-value">{fmt(b.revenue)}</div>
                  <Progress percent={Math.round((b.revenue / maxRev) * 100)} showInfo={false} strokeColor={COLORS[i % COLORS.length]} />
                  <Space size="large" wrap>
                    <span><span className="stat-label">{tr("Sales")}</span><br /><b>{b.sales}</b></span>
                    <span><span className="stat-label">{tr("Cash in")}</span><br /><b>{fmt(b.cash)}</b></span>
                    <span><span className="stat-label">{tr("Items in stock")}</span><br /><b>{b.stockUnits}</b></span>
                    <span><span className="stat-label">{tr("Low stock")}</span><br /><b style={{ color: b.lowStock ? '#d97706' : undefined }}>{b.lowStock}</b></span>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={branches} margin={{ left: -10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={grid} vertical={false} />
              <XAxis dataKey="name" {...axis} />
              <YAxis {...axis} tickFormatter={compact} />
              <Tooltip formatter={(v) => fmt(v)} contentStyle={tipStyle} />
              <Legend iconType="circle" />
              <Bar dataKey="revenue" name={tr("Revenue")} fill="#4f46e5" radius={[8, 8, 0, 0]} barSize={28} />
              <Bar dataKey="cash" name={tr("Cash collected")} fill="#10b981" radius={[8, 8, 0, 0]} barSize={28} />
              <Bar dataKey="discount" name={tr("Discounts")} fill="#f59e0b" radius={[8, 8, 0, 0]} barSize={28} />
              <Bar dataKey="coupon" name={tr("Coupons")} fill="#ef4444" radius={[8, 8, 0, 0]} barSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  );
}
