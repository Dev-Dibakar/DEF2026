import { tr } from '@/locale/i18n';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Space } from 'antd';
import dayjs from 'dayjs';
import { api, fmt } from '../api';

// Receipt sized for an 80mm thermal printer; the app chrome is hidden when printing.
export default function SaleSlip() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sale, setSale] = useState(null);

  useEffect(() => {
    (async () => {
      const r = await api('get', `/sale/read/${id}`);
      setSale(r && r.result);
    })();
  }, [id]);

  if (!sale) return <div style={{ padding: 24 }}>{tr("Loading…")}</div>;
  const line = { display: 'flex', justifyContent: 'space-between' };

  return (
    <div style={{ padding: 24 }}>
      <style>{`
        @media print {
          .navigation, .ant-layout-header, .no-print, .mobile-sidebar-btn { display: none !important; }
          .ant-layout, .ant-layout-content { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body { background: #fff !important; }
          @page { margin: 4mm; }
        }
      `}</style>
      <Space className="no-print" style={{ marginBottom: 16 }}>
        <Button type="primary" onClick={() => window.print()}>{tr("Print")}</Button>
        <Button onClick={() => navigate(`/sale/read/${id}`)}>{tr("Back")}</Button>
      </Space>
      <div style={{ width: 300, margin: '0 auto', fontFamily: 'monospace', fontSize: 13, color: '#000', background: '#fff', padding: 8 }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 16 }}>{tr('Dhaka Electric & Furniture')}</div>
        <div style={{ textAlign: 'center' }}>{sale.shop && sale.shop.name}</div>
        {sale.shop && sale.shop.phone && <div style={{ textAlign: 'center' }}>{sale.shop.phone}</div>}
        <hr />
        <div style={line}><span>Slip #{sale.number}</span><span>{dayjs(sale.date).format('DD/MM/YY HH:mm')}</span></div>
        <div>Customer: {(sale.client && sale.client.name) || tr('Walk-in')}</div>
        <div>Served by: {sale.soldBy && sale.soldBy.name}</div>
        <hr />
        {sale.items.map((i) => (
          <div key={i._id} style={{ marginBottom: 4 }}>
            <div>{i.name}</div>
            <div style={line}><span>{i.quantity} × {fmt(i.price)}</span><span>{fmt(i.total)}</span></div>
          </div>
        ))}
        <hr />
        <div style={line}><span>{tr("Subtotal")}</span><span>{fmt(sale.subTotal)}</span></div>
        {sale.discountAmount > 0 && <div style={line}><span>Discount ({sale.discountPercent}%)</span><span>- {fmt(sale.discountAmount)}</span></div>}
        {sale.couponAmount > 0 && <div style={line}><span>Coupon {sale.couponCode}</span><span>- {fmt(sale.couponAmount)}</span></div>}
        {sale.paymentType === 'emi' && <div style={line}><span>{tr("EMI interest")}</span><span>+ {fmt(sale.emi.interestAmount)}</span></div>}
        <div style={{ ...line, fontWeight: 700, fontSize: 15 }}><span>{tr("TOTAL")}</span><span>{fmt(sale.grandTotal)}</span></div>
        <div style={line}><span>{tr("Paid")}</span><span>{fmt(sale.paid)}</span></div>
        <div style={line}><span>{tr("Due")}</span><span>{fmt(sale.due)}</span></div>
        {sale.paymentType === 'emi' && sale.emi && (
          <>
            <hr />
            <div>EMI: {sale.emi.months} × {fmt(sale.emi.installments[0] && sale.emi.installments[0].amount)}</div>
            <div>First due: {sale.emi.installments[0] && dayjs(sale.emi.installments[0].dueDate).format('DD/MM/YY')}</div>
          </>
        )}
        <hr />
        <div style={{ textAlign: 'center' }}>{tr("Thank you!")}</div>
      </div>
    </div>
  );
}
