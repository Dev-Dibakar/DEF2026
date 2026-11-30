import { tr } from '@/locale/i18n';
import { Tag } from 'antd';
import dayjs from 'dayjs';
import SimpleCrud from '../SimpleCrud';

export default function Coupons() {
  return (
    <SimpleCrud
      title={tr("Coupons")}
      entity="coupon"
      newLabel={tr("Add coupon")}
      canDelete
      initialValues={{ type: 'percent', enabled: true }}
      columns={[
        { title: tr("Code"), dataIndex: 'code', render: (c) => <Tag color="blue">{tr(c)}</Tag> },
        { title: tr("Type"), dataIndex: 'type' },
        { title: tr("Value"), dataIndex: 'value', render: (v, r) => (r.type === 'percent' ? `${v}%` : v) },
        { title: tr("Expires"), dataIndex: 'expiresAt', render: (d) => (d ? dayjs(d).format('YYYY-MM-DD') : '—') },
        { title: tr("Active"), dataIndex: 'enabled', render: (v) => (v ? <Tag color="green">{tr("Active")}</Tag> : <Tag>{tr("Off")}</Tag>) },
      ]}
      fields={[
        { name: 'code', label: tr("Coupon code"), required: true },
        { name: 'type', label: tr("Type"), type: 'select', options: [{ value: 'percent', label: tr("Percent (%)") }, { value: 'fixed', label: tr("Fixed amount") }] },
        { name: 'value', label: tr("Value"), type: 'number', required: true },
        { name: 'enabled', label: tr("Active"), type: 'switch' },
      ]}
    />
  );
}
