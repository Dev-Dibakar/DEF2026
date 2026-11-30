import { tr } from '@/locale/i18n';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Select, Space, Table, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api, fmt } from '../api';
import { useList, useMe } from '../hooks';

export const statusTag = (s) => {
  const map = { completed: 'green', awaiting_approval: 'gold', rejected: 'red', returned: 'default' };
  return <Tag color={map[s]}>{tr(String(s).replace('_', ' '))}</Tag>;
};
export const payTag = (s) => <Tag color={{ paid: 'green', partially: 'orange', unpaid: 'red' }[s]}>{tr(s)}</Tag>;

export default function Sales() {
  const me = useMe();
  const navigate = useNavigate();
  const { data: shops } = useList('/shop/listAll');
  const [shop, setShop] = useState();
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const r = await api('get', '/sale/list', { params: { page, items: 10, sortBy: 'created', sortValue: -1, shop }, silent: true });
      setRows((r && r.result) || []);
      setTotal(r && r.pagination ? r.pagination.count : 0);
      setLoading(false);
    })();
  }, [page, shop]);

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{tr("Sales")}</h2>
        <Space>
          {me.isOwner && <Select allowClear placeholder={tr("All shops")} style={{ width: 180 }} value={shop} onChange={(v) => { setShop(v); setPage(1); }} options={shops.map((s) => ({ value: s._id, label: s.name }))} />}
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/sale/create')}>{tr("New sale")}</Button>
        </Space>
      </Space>
      <Table
        rowKey="_id"
        loading={loading}
        dataSource={rows}
        scroll={{ x: true }}
        pagination={{ current: page, total, pageSize: 10, onChange: setPage, showSizeChanger: false }}
        columns={[
          { title: '#', dataIndex: 'number', render: (n, r) => <Link to={`/sale/read/${r._id}`}>#{n}</Link> },
          { title: tr("Date"), dataIndex: 'date', render: (d) => dayjs(d).format('DD MMM YYYY HH:mm') },
          ...(me.isOwner ? [{ title: tr("Shop"), dataIndex: 'shop', render: (s) => s && s.name }] : []),
          { title: tr("Customer"), dataIndex: 'client', render: (c) => (c && c.name) || tr('Walk-in') },
          { title: tr("Sold by"), dataIndex: 'soldBy', render: (u) => u && u.name },
          { title: tr("Type"), dataIndex: 'paymentType', render: (t) => <Tag>{tr(t.toUpperCase())}</Tag> },
          { title: tr("Total"), dataIndex: 'grandTotal', render: fmt },
          { title: tr("Due"), dataIndex: 'due', render: fmt },
          { title: tr("Payment"), dataIndex: 'paymentStatus', render: payTag },
          { title: tr("Status"), dataIndex: 'status', render: statusTag },
        ]}
      />
    </div>
  );
}
