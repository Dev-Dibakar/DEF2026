import { tr } from '@/locale/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Input, Modal, Space, Table, Tag } from 'antd';
import dayjs from 'dayjs';
import { patch } from '../api';
import { useList, useMe } from '../hooks';

export default function Approvals() {
  const me = useMe();
  const { data, loading, reload } = useList('/approvalrequest/listAll');
  const [deciding, setDeciding] = useState(null); // { row, decision }
  const [note, setNote] = useState('');

  const decide = async () => {
    const r = await patch(`/approvalrequest/decide/${deciding.row._id}`, { decision: deciding.decision, note });
    if (r && r.success) { setDeciding(null); setNote(''); reload(); }
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>{me.isOwner ? 'Approvals inbox' : 'My approval requests'}</h2>
      <Table rowKey="_id" loading={loading} dataSource={data} scroll={{ x: true }} columns={[
        { title: tr("Date"), dataIndex: 'created', render: (d) => dayjs(d).format('DD MMM HH:mm') },
        { title: tr("Type"), dataIndex: 'type', render: (t) => <Tag color={t === 'discount' ? 'blue' : 'purple'}>{tr(t)}</Tag> },
        ...(me.isOwner ? [{ title: tr("Shop"), dataIndex: 'shop', render: (s) => s && s.name }] : []),
        { title: tr("Requested by"), dataIndex: 'requestedBy', render: (u) => u && u.name },
        { title: tr("Details"), dataIndex: 'summary', render: (s, r) => <>{s} {r.sale && <Link to={`/sale/read/${r.sale._id}`}>{tr("view sale")}</Link>}</> },
        { title: tr("Status"), dataIndex: 'status', render: (s) => <Tag color={{ pending: 'gold', approved: 'green', rejected: 'red' }[s]}>{tr(s)}</Tag> },
        ...(me.isOwner ? [{
          title: '',
          render: (_, r) => r.status === 'pending' && (
            <Space>
              <Button type="primary" size="small" onClick={() => setDeciding({ row: r, decision: 'approved' })}>{tr("Approve")}</Button>
              <Button danger size="small" onClick={() => setDeciding({ row: r, decision: 'rejected' })}>{tr("Reject")}</Button>
            </Space>
          ),
        }] : [{ title: tr("Owner note"), dataIndex: 'decisionNote' }]),
      ]} />
      <Modal open={!!deciding} title={deciding && (deciding.decision === 'approved' ? 'Approve request' : 'Reject request')} onOk={decide} onCancel={() => setDeciding(null)} okText={tr("Confirm")} okButtonProps={{ danger: deciding && deciding.decision === 'rejected' }}>
        <p>{deciding && deciding.row.summary}</p>
        <Input.TextArea rows={2} placeholder={tr("Note (optional)")} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </div>
  );
}
