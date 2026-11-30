import { tr } from '@/locale/i18n';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Col, Divider, Input, InputNumber, Radio, Row, Select, Space, Table, Tag, Typography, message } from 'antd';
import { BarcodeOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { api, fmt, post } from '../api';
import { useList, useMe } from '../hooks';

const round2 = (n) => Math.round(n * 100) / 100;

export default function NewSale() {
  const me = useMe();
  const navigate = useNavigate();
  const [shop, setShop] = useState(me.isEmployee ? me.shop : undefined);
  const { data: shops } = useList('/shop/listAll');
  const { data: clients } = useList('/client/listAll');
  const { data: products } = useList('/product/listAll', { enabled: true });
  const { data: stock } = useList('/stocklevel/listAll', shop ? { shop } : { shop: 'none' });
  const { data: plans } = useList('/emiplan/listAll', { enabled: true });

  const [client, setClient] = useState();
  const [lines, setLines] = useState([{ key: 1, product: undefined, quantity: 1 }]);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [paymentType, setPaymentType] = useState('cash');
  const [paidAmount, setPaidAmount] = useState(null);
  const [planId, setPlanId] = useState();
  const [downPayment, setDownPayment] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const stockOf = (pid) => (stock.find((s) => (s.product._id || s.product) === pid) || {}).quantity || 0;
  const priceOf = (pid) => (products.find((p) => p._id === pid) || {}).price || 0;

  const calc = useMemo(() => {
    const subTotal = round2(lines.reduce((s, l) => s + (l.product ? priceOf(l.product) * (l.quantity || 0) : 0), 0));
    const discountAmount = round2((subTotal * (discountPercent || 0)) / 100);
    const after = subTotal - discountAmount;
    let couponAmount = 0;
    if (coupon) couponAmount = round2(Math.min(coupon.type === 'percent' ? (after * coupon.value) / 100 : coupon.value, after));
    const total = round2(after - couponAmount);
    const plan = plans.find((p) => p._id === planId);
    const minDown = plan ? round2((total * plan.minDownPaymentPercent) / 100) : 0;
    const financed = plan ? round2(total - (downPayment || 0)) : 0;
    const interest = plan ? round2((financed * plan.interestRate) / 100) : 0;
    const monthly = plan && plan.months ? round2((financed + interest) / plan.months) : 0;
    const grandTotal = paymentType === 'emi' ? round2(total + interest) : total;
    return { subTotal, discountAmount, couponAmount, total, plan, minDown, financed, interest, monthly, grandTotal };
  }, [lines, discountPercent, coupon, planId, downPayment, paymentType, products, plans]);

  const couponPercent = calc.subTotal > 0 ? (calc.couponAmount / calc.subTotal) * 100 : 0;
  const needsApproval =
    me.isEmployee && (discountPercent > (me.discountLimit || 0) || (calc.couponAmount > 0 && couponPercent > (me.couponLimit || 0)));
  const isEmi = paymentType === 'emi';
  const changePaymentType = (v) => {
    setPaymentType(v);
    if (v === 'emi') { setDiscountPercent(0); setCoupon(null); setCouponInput(''); } // no discount or coupon on EMI
  };

  const applyCoupon = async () => {
    const r = await api('get', '/coupon/validate', { params: { code: couponInput } });
    if (r && r.success) {
      setCoupon(r.result);
      message.success(tr("Coupon applied"));
    } else setCoupon(null);
  };

  const [scan, setScan] = useState('');
  const onScan = async () => {
    const code = scan.trim();
    if (!code) return;
    setScan('');
    if (!shop) return message.error(tr("Choose a shop first"));
    const r = await api('get', '/product/filter', { params: { filter: 'barcode', equal: code }, silent: true });
    const p = r && r.result && r.result[0];
    if (!p) return message.warning(`${tr('Not available in your branch')}: ${code}`);
    if (!p.enabled) return message.warning(`${p.name} is not active`);
    const available = stockOf(p._id);
    setLines((ls) => {
      const existing = ls.find((l) => l.product === p._id);
      if (existing) {
        if (existing.quantity + 1 > available) { message.warning(`Only ${available} of ${p.name} in stock`); return ls; }
        return ls.map((l) => (l.product === p._id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      if (available < 1) { message.warning(`${p.name} is out of stock`); return ls; }
      const blank = ls.length === 1 && !ls[0].product;
      return blank ? [{ key: Date.now(), product: p._id, quantity: 1 }] : [...ls, { key: Date.now(), product: p._id, quantity: 1 }];
    });
  };

  const submit = async () => {
    const items = lines.filter((l) => l.product).map((l) => ({ product: l.product, quantity: l.quantity }));
    if (!shop) return message.error(tr("Choose a shop"));
    if (!items.length) return message.error(tr("Add at least one product"));
    setSaving(true);
    const res = await post('/sale/create', {
      shop,
      client,
      items,
      discountPercent,
      couponCode: coupon ? coupon.code : undefined,
      paymentType,
      paidAmount: paymentType === 'cash' ? (paidAmount === null ? undefined : paidAmount) : undefined,
      emiPlan: paymentType === 'emi' ? planId : undefined,
      downPayment: paymentType === 'emi' ? downPayment : undefined,
      notes,
    });
    setSaving(false);
    if (res && res.success) {
      message.success(res.message);
      navigate(`/sale/read/${res.result._id}`);
    }
  };

  const setLine = (key, patchObj) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patchObj } : l)));

  const columns = [
    {
      title: tr("Product"),
      render: (_, l) => (
        <Select
          style={{ minWidth: 240 }}
          showSearch
          placeholder={tr("Select product")}
          optionFilterProp="label"
          value={l.product}
          onChange={(v) => setLine(l.key, { product: v })}
          options={products.map((p) => ({ value: p._id, label: `${p.name} — ${fmt(p.price)} (stock ${stockOf(p._id)})`, disabled: stockOf(p._id) < 1 }))}
        />
      ),
    },
    {
      title: tr("Qty"),
      width: 110,
      render: (_, l) => <InputNumber min={1} max={l.product ? stockOf(l.product) || 1 : undefined} value={l.quantity} onChange={(v) => setLine(l.key, { quantity: v })} />,
    },
    { title: tr("Price"), width: 120, render: (_, l) => (l.product ? fmt(priceOf(l.product)) : '—') },
    { title: tr("Total"), width: 130, render: (_, l) => (l.product ? fmt(priceOf(l.product) * (l.quantity || 0)) : '—') },
    {
      title: '',
      width: 50,
      render: (_, l) => lines.length > 1 && <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />,
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <h2>{tr("New sale")}</h2>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={15}>
          <Card title={tr("Items")}>
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <Space wrap>
                {me.isOwner && (
                  <Select style={{ width: 200 }} placeholder={tr("Shop")} value={shop} onChange={setShop} options={shops.map((s) => ({ value: s._id, label: s.name }))} />
                )}
                <Select
                  style={{ width: 260 }}
                  allowClear
                  showSearch
                  placeholder={tr("Customer (optional)")}
                  optionFilterProp="label"
                  value={client}
                  onChange={setClient}
                  options={clients.map((c) => ({ value: c._id, label: `${c.name}${c.phone ? ' · ' + c.phone : ''}` }))}
                />
              </Space>
              <Input
                autoFocus
                size="large"
                prefix={<BarcodeOutlined />}
                placeholder={tr("Scan barcode and press Enter")}
                value={scan}
                onChange={(e) => setScan(e.target.value)}
                onPressEnter={onScan}
                allowClear
              />
              <Table size="small" rowKey="key" pagination={false} dataSource={lines} columns={columns} scroll={{ x: true }} />
              <Button icon={<PlusOutlined />} onClick={() => setLines((ls) => [...ls, { key: Date.now(), product: undefined, quantity: 1 }])}>{tr("Add item")}</Button>
              <Input.TextArea rows={2} placeholder={tr("Notes (optional)")} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card title={tr("Discount & payment")}>
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <div>{tr('Discount (%)')}</div>
                <InputNumber min={0} max={100} style={{ width: '100%' }} value={discountPercent} disabled={isEmi || !!coupon} onChange={(v) => setDiscountPercent(v || 0)} />
                {me.isEmployee && (
                  <Typography.Text type="secondary">Your discount limit: {me.discountLimit || 0}% · coupon limit: {me.couponLimit || 0}% (above this needs owner approval)</Typography.Text>
                )}
              </div>
              {(isEmi || discountPercent > 0 || coupon) && (
                <Typography.Text type="secondary">
                  {isEmi ? 'Discounts and coupons are not available on EMI sales.' : 'Use either a discount or a coupon, not both.'}
                </Typography.Text>
              )}
              {needsApproval && (
                <Alert type="warning" showIcon message={tr("Above your limit")} description={tr("The sale will be sent to the owner for approval. Stock is not deducted until it is approved.")} />
              )}
              <div>
                <div>{tr("Coupon")}</div>
                <Space.Compact style={{ width: '100%' }}>
                  <Input value={couponInput} disabled={isEmi || discountPercent > 0} onChange={(e) => setCouponInput(e.target.value)} placeholder={tr("Code")} />
                  <Button disabled={isEmi || discountPercent > 0} onClick={applyCoupon}>{tr("Apply")}</Button>
                </Space.Compact>
                {coupon && <Tag color="green" closable onClose={() => setCoupon(null)} style={{ marginTop: 6 }}>{coupon.code}</Tag>}
              </div>

              <Radio.Group value={paymentType} onChange={(e) => changePaymentType(e.target.value)} optionType="button" buttonStyle="solid">
                <Radio.Button value="cash">{tr("Cash")}</Radio.Button>
                <Radio.Button value="emi">{tr("EMI")}</Radio.Button>
              </Radio.Group>

              {paymentType === 'cash' ? (
                <div>
                  <div>{tr('Paid now (leave empty = full amount)')}</div>
                  <InputNumber min={0} max={calc.total} style={{ width: '100%' }} value={paidAmount} onChange={setPaidAmount} placeholder={String(calc.total)} />
                  {paidAmount !== null && paidAmount < calc.total && <Typography.Text type="warning">Remaining {fmt(calc.total - paidAmount)} will stay as due.</Typography.Text>}
                </div>
              ) : (
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Select placeholder={tr("EMI plan")} value={planId} onChange={(v) => { setPlanId(v); const p = plans.find((x) => x._id === v); setDownPayment(round2((calc.total * (p ? p.minDownPaymentPercent : 0)) / 100)); }} options={plans.map((p) => ({ value: p._id, label: `${p.name} — ${p.months} mo, ${p.interestRate}% interest, ${p.minDownPaymentPercent}% down` }))} />
                  <div>Down payment {calc.plan && <Typography.Text type="secondary">(min {fmt(calc.minDown)})</Typography.Text>}</div>
                  <InputNumber min={calc.minDown} max={calc.total} style={{ width: '100%' }} value={downPayment} onChange={(v) => setDownPayment(v || 0)} />
                  {calc.plan && <Alert type="info" message={`${calc.plan.months} × ${fmt(calc.monthly)} (interest ${fmt(calc.interest)})`} />}
                </Space>
              )}

              <Divider style={{ margin: '4px 0' }} />
              <Row justify="space-between"><span>{tr("Subtotal")}</span><span>{fmt(calc.subTotal)}</span></Row>
              <Row justify="space-between"><span>{tr("Discount")}</span><span>- {fmt(calc.discountAmount)}</span></Row>
              <Row justify="space-between"><span>{tr("Coupon")}</span><span>- {fmt(calc.couponAmount)}</span></Row>
              {paymentType === 'emi' && <Row justify="space-between"><span>{tr("EMI interest")}</span><span>+ {fmt(calc.interest)}</span></Row>}
              <Row justify="space-between"><strong>{tr("Total")}</strong><strong style={{ fontSize: 18 }}>{fmt(calc.grandTotal)}</strong></Row>
              <Button type="primary" size="large" block loading={saving} onClick={submit}>
                {needsApproval ? 'Send for approval' : 'Complete sale'}
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
