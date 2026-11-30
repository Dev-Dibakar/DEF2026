import { tr } from '@/locale/i18n';
import { Tag } from 'antd';
import dayjs from 'dayjs';
import SimpleCrud from '../SimpleCrud';
import { useList } from '../hooks';

export default function Employees() {
  const { data: shops } = useList('/shop/listAll');
  const shopName = (id) => (shops.find((s) => s._id === id) || {}).name || '—';

  return (
    <SimpleCrud
      title={tr("Employees")}
      entity="employee"
      endpoints={{ list: '/employee/list', create: '/employee/create', update: '/employee/update/', remove: '/employee/delete/' }}
      newLabel={tr("Add employee")}
      canDelete
      initialValues={{ discountLimit: 0, couponLimit: 0, enabled: true, permissions: { addProduct: true, editProduct: false } }}
      columns={[
        { title: tr("Name"), render: (_, r) => `${r.name} ${r.surname || ''}` },
        { title: tr("Email"), dataIndex: 'email' },
        { title: tr("Shop"), dataIndex: 'shop', render: shopName },
        { title: tr("Discount limit"), dataIndex: 'discountLimit', render: (v) => `${v}%` },
        { title: tr("Coupon limit"), dataIndex: 'couponLimit', render: (v) => `${v || 0}%` },
        { title: tr("Account created"), dataIndex: 'created', sorter: (a, b) => new Date(a.created) - new Date(b.created), render: (d) => (d ? dayjs(d).format('DD MMM YYYY') : '—') },
        {
          title: tr("Can"),
          render: (_, r) => (
            <>
              {r.permissions?.addProduct && <Tag>{tr("add products")}</Tag>}
              {r.permissions?.editProduct && <Tag>{tr("edit products")}</Tag>}
            </>
          ),
        },
        { title: tr("Status"), dataIndex: 'enabled', render: (v) => (v ? <Tag color="green">{tr("Active")}</Tag> : <Tag color="red">{tr("Disabled")}</Tag>) },
      ]}
      fields={[
        { name: 'name', label: tr("First name"), required: true },
        { name: 'surname', label: tr("Last name") },
        { name: 'email', label: tr("Email (login)"), required: true, disabledFor: 'owner' },
        { name: 'phone', label: tr("Phone") },
        { name: 'password', label: tr("Password (min 6 chars)"), type: 'password', required: false, extra: tr("Leave empty when editing to keep the current password.") },
        { name: 'shop', label: tr("Assigned shop"), type: 'select', required: true, options: shops.map((s) => ({ value: s._id, label: s.name })) },
        { name: 'discountLimit', label: tr("Discount limit (%) without approval"), type: 'number', max: 100 },
        { name: 'couponLimit', label: tr("Coupon limit (% of sale) without approval"), type: 'number', max: 100, extra: tr("A sale can use a discount or a coupon, never both. Above these limits the owner must approve.") },
        { name: ['permissions', 'addProduct'], label: tr("Can add products"), type: 'switch' },
        { name: ['permissions', 'editProduct'], label: tr("Can edit products"), type: 'switch' },
        { name: 'enabled', label: tr("Account active"), type: 'switch', editOnly: true },
      ]}
    />
  );
}
