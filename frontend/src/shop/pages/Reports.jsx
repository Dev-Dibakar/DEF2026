import { tr } from '@/locale/i18n';
import { useEffect, useState } from 'react';
import { Card, DatePicker, Select, Space, Statistic, Table, Tabs, Tag } from 'antd';
import dayjs from 'dayjs';
import { api, fmt } from '../api';
import { useList, useMe } from '../hooks';

const DAY = 'YYYY-MM-DD';

function useReport(url, params) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);
  useEffect(() => {
    (async () => {
      setLoading(true);
      const r = await api('get', url, { params });
      setData(r && r.result);
      setLoading(false);
    })();
  }, [url, key]);
  return { data, loading };
}

function DailyCash({ shop }) {
  const [date, setDate] = useState(dayjs());
  const { data, loading } = useReport('/report/daily-cash', { date: date.format(DAY), shop });
  const kinds = ['sale', 'down', 'due', 'emi', 'refund'];
  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <DatePicker value={date} onChange={(d) => d && setDate(d)} allowClear={false} />
      <Card><Statistic title={tr("Total cash collected")} value={fmt(data ? data.grandTotal : 0)} /></Card>
      <Table rowKey="shop" loading={loading} pagination={false} dataSource={(data && data.shops) || []} scroll={{ x: true }} locale={{ emptyText: tr("No collections on this day") }} columns={[
        { title: tr("Shop"), dataIndex: 'shopName' },
        ...kinds.map((k) => ({ title: k === 'down' ? 'EMI down' : k === 'emi' ? 'EMI instalments' : k === 'due' ? 'Dues' : k === 'sale' ? 'Sales' : 'Refunds', render: (_, r) => fmt(r.byKind[k] || 0) })),
        { title: tr("Net"), dataIndex: 'total', render: (t) => <strong>{fmt(t)}</strong> },
      ]} />
    </Space>
  );
}

function Concessions({ shop }) {
  const [range, setRange] = useState([dayjs().startOf('month'), dayjs()]);
  const { data, loading } = useReport('/report/concessions', { from: range[0].format(DAY), to: range[1].format(DAY), shop });
  const t = (data && data.totals) || {};
  const cols = [
    { title: tr("Discounts given"), dataIndex: 'discountCount' },
    { title: tr("Discount amount"), dataIndex: 'discountAmount', render: fmt },
    { title: tr("Coupons used"), dataIndex: 'couponCount' },
    { title: tr("Coupon amount"), dataIndex: 'couponAmount', render: fmt },
  ];
  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <DatePicker.RangePicker value={range} onChange={(v) => v && v[0] && setRange(v)} allowClear={false} />
      <Space size="large" wrap>
        <Card><Statistic title={tr("Discounts given")} value={t.discountCount || 0} suffix={`· ${fmt(t.discountAmount)}`} /></Card>
        <Card><Statistic title={tr("Coupons used")} value={t.couponCount || 0} suffix={`· ${fmt(t.couponAmount)}`} /></Card>
      </Space>
      <Table title={() => tr("By shop")} rowKey="name" loading={loading} pagination={false} dataSource={(data && data.shops) || []} scroll={{ x: true }} columns={[{ title: tr("Shop"), dataIndex: 'name' }, ...cols]} />
      <Table title={() => tr("By employee")} rowKey="name" pagination={false} dataSource={(data && data.sellers) || []} scroll={{ x: true }} columns={[{ title: tr("Employee"), dataIndex: 'name' }, { title: tr("Shop"), dataIndex: 'shopName' }, ...cols]} />
      <Table title={() => tr("By coupon code")} rowKey="code" pagination={false} dataSource={(data && data.coupons) || []} scroll={{ x: true }} columns={[{ title: tr("Code"), dataIndex: 'code' }, { title: tr("Times used"), dataIndex: 'uses' }, { title: tr("Amount given"), dataIndex: 'amount', render: fmt }]} />
    </Space>
  );
}

function Sellers({ shop, isOwner }) {
  const [range, setRange] = useState([dayjs().startOf('month'), dayjs()]);
  const { data, loading } = useReport('/report/sellers', { from: range[0].format(DAY), to: range[1].format(DAY), shop });
  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <DatePicker.RangePicker value={range} onChange={(v) => v && v[0] && setRange(v)} allowClear={false} />
      <Table rowKey="seller" loading={loading} pagination={false} dataSource={data || []} scroll={{ x: true }} locale={{ emptyText: tr("No sales in this period") }} columns={[
        { title: tr("Seller"), dataIndex: 'name' },
        { title: tr("Shop"), dataIndex: 'shopName' },
        { title: tr("Sales"), dataIndex: 'sales' },
        ...(isOwner ? [
          { title: tr("Revenue"), dataIndex: 'revenue', render: fmt },
          { title: tr("Collected"), dataIndex: 'collected', render: fmt },
          { title: tr("Discounts given"), dataIndex: 'discountGiven', render: fmt },
        ] : []),
      ]} />
    </Space>
  );
}

function StockReport({ shop }) {
  const { data, loading } = useReport('/report/stock', { shop });
  return (
    <Table rowKey="_id" loading={loading} dataSource={data || []} pagination={{ pageSize: 15 }} scroll={{ x: true }} columns={[
      { title: tr("Product"), dataIndex: 'product', render: (p) => p && p.name },
      { title: tr("Shop"), dataIndex: 'shop', render: (s) => s && s.name },
      { title: tr("Qty"), dataIndex: 'quantity', sorter: (a, b) => a.quantity - b.quantity, render: (q) => (q <= 2 ? <Tag color={q === 0 ? 'red' : 'orange'}>{q}</Tag> : q) },
    ]} />
  );
}

export default function Reports() {
  const me = useMe();
  const { data: shops } = useList('/shop/listAll');
  const [shop, setShop] = useState();
  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{tr('Reports')} {me.isEmployee && <Tag>{tr("your shop")}</Tag>}</h2>
        {me.isOwner && <Select allowClear placeholder={tr("All shops")} style={{ width: 180 }} value={shop} onChange={setShop} options={shops.map((s) => ({ value: s._id, label: s.name }))} />}
      </Space>
      <Tabs items={[
        { key: 'cash', label: tr("Daily cash"), children: <DailyCash shop={shop} /> },
        { key: 'sellers', label: tr("Seller report"), children: <Sellers shop={shop} isOwner={me.isOwner} /> },
        ...(me.isOwner ? [{ key: 'concessions', label: tr("Discounts & coupons"), children: <Concessions shop={shop} /> }] : []),
        { key: 'stock', label: tr("Stock"), children: <StockReport shop={shop} /> },
      ]} />
    </div>
  );
}
