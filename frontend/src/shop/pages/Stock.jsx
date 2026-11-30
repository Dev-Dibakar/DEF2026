import { tr } from '@/locale/i18n';
import { useState } from 'react';
import { Button, Card, Empty, Input, InputNumber, Modal, Radio, Select, Space, Table, Tabs, Tag } from 'antd';
import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';
import { api, post } from '../api';
import { useList, useMe } from '../hooks';

// Employee: can look up whether another branch has a product, but cannot sell from it.
function OtherBranches() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const search = async () => {
    if (q.trim().length < 2) return;
    setLoading(true);
    const r = await api('get', '/stock/availability', { params: { q: q.trim() } });
    setRows((r && r.result) || []);
    setLoading(false);
  };
  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Input.Search size="large" allowClear enterButton={tr("Check")} loading={loading} placeholder={tr("Product name or barcode")} value={q} onChange={(e) => setQ(e.target.value)} onSearch={search} />
      <Tag color="blue">{tr("You can only see whether other branches have it. Sales are always from your own branch.")}</Tag>
      {rows && rows.length === 0 && <Empty description={tr("No product found")} />}
      {(rows || []).map((r) => (
        <Card key={r.product._id} size="small" title={r.product.name} extra={<Tag>{tr(r.product.category)}</Tag>}>
          <Space size="large" wrap>
            {r.branches.map((b) => (
              <span key={b.shopId}>
                {b.available ? <CheckCircleFilled style={{ color: '#10b981' }} /> : <CloseCircleFilled style={{ color: '#ef4444' }} />}{' '}
                <b>{b.shopName}</b> {b.isMine && <Tag color="purple">{tr("Your branch")}</Tag>} — {b.available ? tr('Available') : tr('Not available')}
              </span>
            ))}
          </Space>
        </Card>
      ))}
    </Space>
  );
}

// Owner: every product against every branch.
function BranchMatrix({ shops }) {
  const { data, loading } = useList('/stocklevel/listAll');
  const byProduct = {};
  for (const r of data) {
    const id = r.product && r.product._id;
    if (!id) continue;
    byProduct[id] = byProduct[id] || { _id: id, name: r.product.name, category: r.product.category, qty: {} };
    byProduct[id].qty[r.shop._id] = r.quantity;
  }
  const rows = Object.values(byProduct).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Table rowKey="_id" loading={loading} dataSource={rows} pagination={{ pageSize: 15 }} scroll={{ x: true }} columns={[
      { title: tr("Product"), dataIndex: 'name' },
      { title: tr("Category"), dataIndex: 'category', render: (c) => <Tag>{tr(c)}</Tag> },
      ...shops.map((s) => ({ title: s.name, align: 'center', render: (_, r) => { const q = r.qty[s._id] || 0; return q > 0 ? <Tag color={q <= 2 ? 'orange' : 'green'}>{q}</Tag> : <Tag>0</Tag>; } })),
      { title: tr("Total"), align: 'center', render: (_, r) => <b>{Object.values(r.qty).reduce((a, b) => a + b, 0)}</b> },
    ]} />
  );
}

export default function Stock() {
  const me = useMe();
  const { data: shops } = useList('/shop/listAll');
  const [shop, setShop] = useState();
  const { data, loading, reload } = useList('/stocklevel/listAll', shop ? { shop } : {});
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState({ product: undefined, shop: undefined });
  const [mode, setMode] = useState('add');
  const [qty, setQty] = useState(1);
  const { data: allProducts } = useList('/product/listAll');

  // employees pick from products their branch already tracks (they cannot see other branches' products)
  const productOptions = me.isOwner
    ? allProducts.map((p) => ({ value: p._id, label: p.name }))
    : data.filter((r) => r.product).map((r) => ({ value: r.product._id, label: r.product.name }));

  const openFor = (row) => {
    setTarget({ product: row ? row.product._id : undefined, shop: row ? row.shop._id : shop });
    setMode('add');
    setQty(1);
    setOpen(true);
  };
  const save = async () => {
    const r = await post('/stock/adjust', { product: target.product, shop: me.isOwner ? target.shop : undefined, quantity: qty, mode });
    if (r && r.success) { setOpen(false); reload(); }
  };

  const mine = (
    <>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <span />
        <Space>
          {me.isOwner && <Select allowClear placeholder={tr("All shops")} style={{ width: 180 }} value={shop} onChange={setShop} options={shops.map((s) => ({ value: s._id, label: s.name }))} />}
          <Button type="primary" onClick={() => openFor(null)}>{tr("Add / update stock")}</Button>
        </Space>
      </Space>
      <Table rowKey="_id" loading={loading} dataSource={data} pagination={{ pageSize: 15 }} scroll={{ x: true }} columns={[
        { title: tr("Product"), dataIndex: 'product', render: (p) => p && p.name, sorter: (a, b) => (a.product?.name || '').localeCompare(b.product?.name || '') },
        ...(me.isOwner ? [{ title: tr("Shop"), dataIndex: 'shop', render: (s) => s && s.name }] : []),
        { title: tr("Quantity"), dataIndex: 'quantity', sorter: (a, b) => a.quantity - b.quantity, render: (q) => (q <= 2 ? <Tag color={q === 0 ? 'red' : 'orange'}>{q} low</Tag> : q) },
        { title: '', render: (_, r) => <a onClick={() => openFor(r)}>{tr("Adjust")}</a> },
      ]} />
    </>
  );

  return (
    <div style={{ padding: 24 }}>
      <h2>{tr('Stock')} {me.isEmployee && <Tag>{tr("your shop")}</Tag>}</h2>
      <Tabs items={[
        { key: 'mine', label: me.isOwner ? 'Stock list' : 'My branch', children: mine },
        me.isOwner
          ? { key: 'matrix', label: tr("Branch-wise products"), children: <BranchMatrix shops={shops} /> }
          : { key: 'others', label: tr("Check other branches"), children: <OtherBranches /> },
      ]} />
      <Modal title={tr("Add / update stock")} open={open} onOk={save} onCancel={() => setOpen(false)} okText={tr("Save")}>
        <Space direction="vertical" style={{ width: '100%' }}>
          {me.isOwner && <Select style={{ width: '100%' }} placeholder={tr("Shop")} value={target.shop} onChange={(v) => setTarget((t) => ({ ...t, shop: v }))} options={shops.map((s) => ({ value: s._id, label: s.name }))} />}
          <Select style={{ width: '100%' }} showSearch optionFilterProp="label" placeholder={tr("Product")} value={target.product} onChange={(v) => setTarget((t) => ({ ...t, product: v }))} options={productOptions} />
          <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
            <Radio.Button value="add">{tr("Add units")}</Radio.Button>
            <Radio.Button value="set">{tr("Set exact count")}</Radio.Button>
          </Radio.Group>
          <InputNumber style={{ width: '100%' }} min={mode === 'set' ? 0 : 1} precision={0} value={qty} onChange={setQty} />
        </Space>
      </Modal>
    </div>
  );
}
