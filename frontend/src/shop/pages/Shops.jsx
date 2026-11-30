import { tr } from '@/locale/i18n';
import SimpleCrud from '../SimpleCrud';

export default function Shops() {
  return (
    <SimpleCrud
      title={tr("Shops")}
      entity="shop"
      newLabel={tr("Add shop")}
      canDelete
      columns={[
        { title: tr("Name"), dataIndex: 'name' },
        { title: tr("Code"), dataIndex: 'code' },
        { title: tr("Phone"), dataIndex: 'phone' },
        { title: tr("Address"), dataIndex: 'address' },
      ]}
      fields={[
        { name: 'name', label: tr("Shop name"), required: true },
        { name: 'code', label: tr("Short code") },
        { name: 'phone', label: tr("Phone") },
        { name: 'address', label: tr("Address") },
      ]}
    />
  );
}
