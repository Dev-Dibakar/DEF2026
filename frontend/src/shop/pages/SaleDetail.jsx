import { tr } from '@/locale/i18n';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Descriptions, Form, Input, InputNumber, Modal, Radio, Space, Table, Tag } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api, fmt, post } from '../api';
import { useMe } from '../hooks';
import { payTag, statusTag } from './Sales';

export default function SaleDetail() {
  const { id } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const [sale, setSale] = useState(null);
  const [payments, setPayments] = useState([]);
  const [returns, setReturns] = useState([]);
  const [payOpen, setPayOpen] = useState(false);
  const [retOpen, setRetOpen] = useState(false);
  const [amount, setAmount] = useState(null);
  const [retType, setRetType] = useState('return');
  const [retQty, setRetQty] = useState({});
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    const r = await api('get', `/sale/read/${id}`);
    setSale(r && r.result);
    const p = await api('get', '/salepayment/filter', { params: { filter: 'sale', equal: id }, silent: true });
    setPayments((p && p.result) || []);
    const q = await api('get', '/salereturn/filter', { params: { filter: 'sale', equal: id }, silent: true });
    setReturns((q && q.result) || []);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (!sale) return <div style={{ padding: 24 }}>{tr("Loading…")}</div>;

  const pay = async () => {
    const r = await post('/salepayment/create', { sale: id, amount });
    if (r && r.success) { setPayOpen(false); setAmount(null); load(); }
  };
  const sendReturn = async () => {
    const items = Object.entries(retQty).filter(([, q]) => q > 0).map(([product, quantity]) => ({ product, quantity }));
    const r = await post('/salereturn/create', { sale: id, type: retType, items, reason });
    if (r && r.success) { setRetOpen(false); setRetQty({}); setReason(''); load(); }
  };

  const canReturn = sale.status === 'completed' && sale.items.some((i) => i.returnedQty < i.quantity);

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }} wrap>
        <h2 style={{ margin: 0 }}>{tr('Sale')} #{sale.number} {statusTag(sale.status)} {payTag(sale.paymentStatus)}</h2>
        <Space wrap>
          <Button icon={<PrinterOutlined />} onClick={() => navigate(`/sale/slip/${id}`)}>{tr("Print slip")}</Button>
          {sale.status === 'completed' && sale.due > 0 && <Button type="primary" onClick={() => { setAmount(null); setPayOpen(true); }}>{tr("Collect payment")}</Button>}
          {canReturn && <Button danger onClick={() => setRetOpen(true)}>{me.isOwner ? 'Return / exchange' : 'Request return / exchange'}</Button>}
        </Space>
      </Space>

      {sale.status === 'awaiting_approval' && <Alert style={{ marginBottom: 16 }} type="warning" showIcon message={tr("Waiting for the owner to approve the discount. Stock and payment are not recorded yet.")} />}
      {sale.status === 'rejected' && <Alert style={{ marginBottom: 16 }} type="error" showIcon message={tr("The owner rejected this discount. Create a new sale with a lower discount.")} />}

      <Card style={{ marginBottom: 16 }}>
        <Descriptions column={{ xs: 1, md: 3 }} size="small">
          <Descriptions.Item label={tr("Date")}>{dayjs(sale.date).format('DD MMM YYYY HH:mm')}</Descriptions.Item>
          <Descriptions.Item label={tr("Shop")}>{sale.shop && sale.shop.name}</Descriptions.Item>
          <Descriptions.Item label={tr("Sold by")}>{sale.soldBy && sale.soldBy.name}</Descriptions.Item>
          <Descriptions.Item label={tr("Customer")}>{(sale.client && sale.client.name) || tr('Walk-in')} {sale.client && sale.client.phone}</Descriptions.Item>
          <Descriptions.Item label={tr("Payment type")}><Tag>{tr(sale.paymentType.toUpperCase())}</Tag></Descriptions.Item>
          {sale.notes && <Descriptions.Item label={tr("Notes")}>{sale.notes}</Descriptions.Item>}
        </Descriptions>
      </Card>

      <Card title={tr("Items")} style={{ marginBottom: 16 }}>
        <Table size="small" rowKey="_id" pagination={false} dataSource={sale.items} columns={[
          { title: tr("Product"), dataIndex: 'name' },
          { title: tr("Qty"), dataIndex: 'quantity' },
          { title: tr("Returned"), dataIndex: 'returnedQty', render: (v) => v || '' },
          { title: tr("Price"), dataIndex: 'price', render: fmt },
          { title: tr("Total"), dataIndex: 'total', render: fmt },
        ]} />
        <Descriptions column={1} size="small" style={{ marginTop: 16, maxWidth: 360, marginLeft: 'auto' }}>
          <Descriptions.Item label={tr("Subtotal")}>{fmt(sale.subTotal)}</Descriptions.Item>
          <Descriptions.Item label={`Discount (${sale.discountPercent}%)`}>- {fmt(sale.discountAmount)}</Descriptions.Item>
          {sale.couponCode && <Descriptions.Item label={`Coupon ${sale.couponCode}`}>- {fmt(sale.couponAmount)}</Descriptions.Item>}
          {sale.paymentType === 'emi' && <Descriptions.Item label={tr("EMI interest")}>+ {fmt(sale.emi.interestAmount)}</Descriptions.Item>}
          <Descriptions.Item label={<strong>{tr("Total")}</strong>}><strong>{fmt(sale.grandTotal)}</strong></Descriptions.Item>
          <Descriptions.Item label={tr("Paid")}>{fmt(sale.paid)}</Descriptions.Item>
          {sale.refunded > 0 && <Descriptions.Item label={tr("Refunded")}>{fmt(sale.refunded)}</Descriptions.Item>}
          <Descriptions.Item label={<strong>{tr("Due")}</strong>}><strong style={{ color: sale.due > 0 ? '#cf1322' : undefined }}>{fmt(sale.due)}</strong></Descriptions.Item>
        </Descriptions>
      </Card>

      {sale.paymentType === 'emi' && sale.emi && (
        <Card title={`EMI schedule — ${sale.emi.planName}`} style={{ marginBottom: 16 }}>
          <Table size="small" rowKey="no" pagination={false} dataSource={sale.emi.installments} columns={[
            { title: '#', dataIndex: 'no' },
            { title: tr("Due date"), dataIndex: 'dueDate', render: (d) => dayjs(d).format('DD MMM YYYY') },
            { title: tr("Amount"), dataIndex: 'amount', render: fmt },
            { title: tr("Paid"), dataIndex: 'paid', render: fmt },
            { title: tr("Status"), render: (_, r) => r.paid >= r.amount ? <Tag color="green">{tr("Paid")}</Tag> : dayjs(r.dueDate).isBefore(dayjs()) ? <Tag color="red">{tr("Overdue")}</Tag> : r.paid > 0 ? <Tag color="orange">{tr("Partial")}</Tag> : <Tag>{tr("Upcoming")}</Tag> },
          ]} />
        </Card>
      )}

      <Card title={tr("Payments")} style={{ marginBottom: 16 }}>
        <Table size="small" rowKey="_id" pagination={false} dataSource={payments} locale={{ emptyText: tr("No payments yet") }} columns={[
          { title: tr("Date"), dataIndex: 'date', render: (d) => dayjs(d).format('DD MMM YYYY HH:mm') },
          { title: tr("Kind"), dataIndex: 'kind', render: (k) => <Tag>{tr(k)}</Tag> },
          { title: tr("Amount"), dataIndex: 'amount', render: (a) => <span style={{ color: a < 0 ? '#cf1322' : undefined }}>{fmt(a)}</span> },
          { title: tr("Received by"), dataIndex: 'receivedBy', render: (u) => u && u.name },
        ]} />
      </Card>

      {returns.length > 0 && (
        <Card title={tr("Returns & exchanges")}>
          <Table size="small" rowKey="_id" pagination={false} dataSource={returns} columns={[
            { title: tr("Date"), dataIndex: 'created', render: (d) => dayjs(d).format('DD MMM YYYY') },
            { title: tr("Type"), dataIndex: 'type', render: (t) => <Tag>{tr(t)}</Tag> },
            { title: tr("Items"), dataIndex: 'items', render: (it) => it.map((i) => `${i.quantity} × ${i.name}`).join(', ') },
            { title: tr("Refund"), dataIndex: 'refundAmount', render: fmt },
            { title: tr("Status"), dataIndex: 'status', render: (s) => <Tag color={{ pending: 'gold', approved: 'green', rejected: 'red' }[s]}>{tr(s)}</Tag> },
          ]} />
        </Card>
      )}

      <Modal title={tr("Collect payment")} open={payOpen} onOk={pay} onCancel={() => setPayOpen(false)} okText={tr("Record payment")}>
        <p>{tr("Outstanding:")}<strong>{fmt(sale.due)}</strong></p>
        <InputNumber style={{ width: '100%' }} min={0.01} max={sale.due} value={amount} onChange={setAmount} placeholder={tr("Amount received")} />
      </Modal>

      <Modal title={me.isOwner ? 'Return / exchange' : 'Request return / exchange'} open={retOpen} onOk={sendReturn} onCancel={() => setRetOpen(false)} okText={me.isOwner ? 'Process' : 'Send to owner'}>
        <Space direction="vertical" style={{ width: '100%' }}>
          <Radio.Group value={retType} onChange={(e) => setRetType(e.target.value)}>
            <Radio.Button value="return">{tr('Return (refund)')}</Radio.Button>
            <Radio.Button value="exchange">{tr('Exchange (no refund)')}</Radio.Button>
          </Radio.Group>
          {sale.items.filter((i) => i.returnedQty < i.quantity).map((i) => (
            <Space key={i._id} style={{ width: '100%', justifyContent: 'space-between' }}>
              <span>{i.name} <Tag>max {i.quantity - i.returnedQty}</Tag></span>
              <InputNumber min={0} max={i.quantity - i.returnedQty} value={retQty[i.product] || 0} onChange={(v) => setRetQty((q) => ({ ...q, [i.product]: v || 0 }))} />
            </Space>
          ))}
          <Input.TextArea rows={2} placeholder={tr("Reason")} value={reason} onChange={(e) => setReason(e.target.value)} />
          {!me.isOwner && <Alert type="info" message={tr("Stock and refund change only after the owner approves.")} />}
        </Space>
      </Modal>
    </div>
  );
}
