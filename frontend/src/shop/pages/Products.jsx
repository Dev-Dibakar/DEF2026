import { tr } from '@/locale/i18n';
import { useState } from 'react';
import { Button, InputNumber, Modal, Space, Tag } from 'antd';
import { BarcodeOutlined, PrinterOutlined } from '@ant-design/icons';
import SimpleCrud from '../SimpleCrud';
import Barcode from '../Barcode';
import { fmt } from '../api';
import { useList, useMe } from '../hooks';

const CATEGORIES = [
  { value: 'electric', label: tr("Electric") },
  { value: 'furniture', label: tr("Furniture") },
  { value: 'other', label: tr("Other") },
];

function LabelModal({ product, onClose }) {
  const [copies, setCopies] = useState(8);
  if (!product) return null;
  return (
    <Modal open title={`Barcode labels — ${product.name}`} onCancel={onClose} width={720} footer={
      <Space>
        <Button onClick={onClose}>{tr("Close")}</Button>
        <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>{tr("Print")}</Button>
      </Space>
    }>
      <Space style={{ marginBottom: 16 }}>{tr("Copies")}<InputNumber min={1} max={60} value={copies} onChange={(v) => setCopies(v || 1)} /></Space>
      <div className="label-sheet">
        {Array.from({ length: copies }).map((_, i) => (
          <div className="label" key={i}>
            <div className="n">{product.name}</div>
            <Barcode value={product.barcode} height={36} width={1.5} />
            <div className="p">{fmt(product.price)}</div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function Products() {
  const me = useMe();
  const { data: shops } = useList('/shop/listAll');
  const [labelFor, setLabelFor] = useState(null);
  const canAdd = me.isOwner || (me.permissions && me.permissions.addProduct);
  const canEdit = me.isOwner || (me.permissions && me.permissions.editProduct);

  return (
    <>
      <SimpleCrud
        title={tr("Products")}
        entity="product"
        newLabel={tr("Add product")}
        canCreate={!!canAdd}
        canEdit={!!canEdit}
        canDelete={me.isOwner}
        initialValues={{ category: 'electric', enabled: true }}
        rowActions={(row) => <a onClick={() => setLabelFor(row)}><BarcodeOutlined />{tr("Label")}</a>}
        columns={[
          { title: tr("Name"), dataIndex: 'name' },
          { title: tr("Barcode"), dataIndex: 'barcode', render: (b) => <Barcode value={b} height={28} width={1.1} /> },
          { title: tr("SKU"), dataIndex: 'sku' },
          { title: tr("Category"), dataIndex: 'category', render: (c) => <Tag>{tr(c)}</Tag> },
          { title: tr("Price"), dataIndex: 'price', render: fmt },
          { title: tr("Active"), dataIndex: 'enabled', render: (v) => (v ? <Tag color="green">{tr("Active")}</Tag> : <Tag>{tr("Hidden")}</Tag>) },
        ]}
        fields={[
          { name: 'name', label: tr("Product name"), required: true },
          { name: 'barcode', label: tr("Barcode"), extra: tr("Scan the manufacturer barcode here, or leave empty to generate one automatically.") },
          { name: 'sku', label: tr("SKU / model") },
          { name: 'category', label: tr("Category"), type: 'select', options: CATEGORIES },
          {
            name: 'price',
            label: tr("Selling price"),
            type: 'number',
            required: true,
            disabledFor: 'employee',
            extra: me.isEmployee ? 'Only the owner can change a price after the product is created.' : undefined,
          },
          { name: 'enabled', label: tr("Active"), type: 'switch', ownerOnly: true, editOnly: true },
          ...(me.isOwner
            ? [{ name: 'shop', label: tr("Opening stock in shop"), type: 'select', createOnly: true, options: shops.map((s) => ({ value: s._id, label: s.name })) }]
            : []),
          { name: 'initialStock', label: tr("Opening stock quantity"), type: 'number', createOnly: true },
        ]}
      />
      <LabelModal product={labelFor} onClose={() => setLabelFor(null)} />
    </>
  );
}
