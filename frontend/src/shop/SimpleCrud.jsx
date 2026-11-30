import { tr } from '@/locale/i18n';
import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { api, del, patch, post } from './api';
import { useList, useMe } from './hooks';

// Small generic list + create/edit modal used by Shops, Products, EMI plans, Coupons, Employees.
// field: { name, label, type: text|number|select|switch|password, options, required, createOnly,
//          ownerOnly, disabledFor: 'employee', min, max, extra }
export default function SimpleCrud({
  title,
  entity,
  endpoints = {},
  columns,
  fields,
  canCreate = true,
  canEdit = true,
  canDelete = false,
  initialValues = {},
  newLabel,
  toolbar,
  rowActions,
}) {
  const me = useMe();
  const listUrl = endpoints.list || `/${entity}/listAll`;
  const { data, loading, reload } = useList(listUrl);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const visibleFields = fields.filter(
    (f) => !(f.ownerOnly && !me.isOwner) && !(f.createOnly && editing) && !(f.editOnly && !editing)
  );

  const openNew = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue(initialValues);
    setOpen(true);
  };
  const openEdit = (row) => {
    setEditing(row);
    form.resetFields();
    form.setFieldsValue({ ...row, shop: row.shop && row.shop._id ? row.shop._id : row.shop });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    setSaving(true);
    const res = editing
      ? await patch((endpoints.update || `/${entity}/update/`) + editing._id, values)
      : await post(endpoints.create || `/${entity}/create`, values);
    setSaving(false);
    if (res && res.success) {
      message.success(res.message || 'Saved');
      setOpen(false);
      reload();
    }
  };

  const remove = async (row) => {
    const res = await del((endpoints.remove || `/${entity}/delete/`) + row._id);
    if (res && res.success) reload();
  };

  const renderField = (f) => {
    const disabled = f.disabledFor && editing && me.role === f.disabledFor;
    if (f.type === 'number') return <InputNumber style={{ width: '100%' }} min={f.min ?? 0} max={f.max} disabled={disabled} />;
    if (f.type === 'select') return <Select options={f.options} showSearch optionFilterProp="label" disabled={disabled} />;
    if (f.type === 'switch') return <Switch />;
    if (f.type === 'password') return <Input.Password autoComplete="new-password" />;
    return <Input disabled={disabled} />;
  };

  const actionCol = {
    title: '',
    key: 'actions',
    width: 200,
    render: (_, row) => (
      <Space>
        {rowActions && rowActions(row)}
        {canEdit && <a onClick={() => openEdit(row)}>{tr("Edit")}</a>}
        {canDelete && (
          <Popconfirm title={tr("Delete this record?")} onConfirm={() => remove(row)}>
            <a style={{ color: '#cf1322' }}>{tr("Delete")}</a>
          </Popconfirm>
        )}
      </Space>
    ),
  };

  return (
    <div style={{ padding: 24 }}>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <Space>
          {toolbar}
          {canCreate && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openNew}>
              {newLabel || 'Add new'}
            </Button>
          )}
        </Space>
      </Space>
      <Table rowKey="_id" loading={loading} dataSource={data} columns={[...columns, actionCol]} pagination={{ pageSize: 12 }} scroll={{ x: true }} />
      <Modal
        title={editing ? `${tr('Edit')} ${title}` : newLabel || `${tr('New')} ${title}`}
        open={open}
        onOk={submit}
        confirmLoading={saving}
        onCancel={() => setOpen(false)}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          {visibleFields.map((f) => (
            <Form.Item
              key={Array.isArray(f.name) ? f.name.join('.') : f.name}
              name={f.name}
              label={f.label}
              valuePropName={f.type === 'switch' ? 'checked' : 'value'}
              rules={f.required ? [{ required: true, message: `${f.label} ${tr('is required')}` }] : []}
              extra={f.extra}
            >
              {renderField(f)}
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </div>
  );
}

export const yesNo = (v) => (v ? <Tag color="green">{tr("Yes")}</Tag> : <Tag>{tr("No")}</Tag>);
export { api };
