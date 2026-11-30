import { tr } from '@/locale/i18n';
import SimpleCrud from '../SimpleCrud';

export default function EmiPlans() {
  return (
    <SimpleCrud
      title={tr("EMI plans")}
      entity="emiplan"
      newLabel={tr("Add EMI plan")}
      canDelete
      initialValues={{ interestRate: 0, minDownPaymentPercent: 0 }}
      columns={[
        { title: tr("Plan"), dataIndex: 'name' },
        { title: tr("Months"), dataIndex: 'months' },
        { title: tr("Interest"), dataIndex: 'interestRate', render: (v) => `${v}%` },
        { title: tr("Min. down payment"), dataIndex: 'minDownPaymentPercent', render: (v) => `${v}%` },
      ]}
      fields={[
        { name: 'name', label: tr("Plan name"), required: true },
        { name: 'months', label: tr("Number of monthly instalments"), type: 'number', required: true, min: 1 },
        { name: 'interestRate', label: tr("Interest (% of financed amount, flat)"), type: 'number', max: 100 },
        { name: 'minDownPaymentPercent', label: tr("Minimum down payment (%)"), type: 'number', max: 100 },
      ]}
    />
  );
}
