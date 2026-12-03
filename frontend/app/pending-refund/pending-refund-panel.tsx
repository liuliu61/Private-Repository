'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { Button, Card, Form, Input, InputNumber, Modal, Space, Table, Tag, Typography, message } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';

type Row = {
  id: string; requestNo: string; customerName?: string; promotionAccountName?: string;
  amount: string; amountLabel: string; fundType: string; cashAmount?: string;
  promotionAccountBalance?: string; status: string; statusLabel: string;
  rejectReason?: string; createdAt: string; remark?: string;
};

export default function PendingRefundPanel({ token, onError }: {
  token: string; onError: (error: string) => void;
}) {
  const [data, setData] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [approveRow, setApproveRow] = useState<Row | null>(null);
  const [rejectRow, setRejectRow] = useState<Row | null>(null);
  const [form] = Form.useForm();
  const [rejectForm] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiRequest<{ items: Row[]; total: number }>('/portal/admin/refund-requests?status=PENDING&page=1&pageSize=50', token);
      setData(d.items || []);
      setTotal(d.total || 0);
    } catch (e: any) { onError(e.message || '加载失败'); }
    finally { setLoading(false); }
  }, [token, onError]);

  useEffect(() => { load(); }, [load]);

  const openApprove = (row: Row) => {
    setApproveRow(row);
    form.setFieldsValue({ amount: row.amountLabel === '全退' ? undefined : Number(row.amount) });
  };

  const submitApprove = async (values: any) => {
    if (!approveRow) return;
    try {
      const r = await apiRequest<{ cashAmount: string }>(`/portal/admin/refund-requests/${approveRow.id}/approve`, token, {
        method: 'POST', body: JSON.stringify({ amount: values.amount }),
      });
      message.success(`退款已通过，退回现金 ¥${r.cashAmount}`);
      setApproveRow(null); load();
    } catch (e: any) { onError(e.message || '操作失败'); }
  };

  const submitReject = async (values: any) => {
    if (!rejectRow) return;
    try {
      await apiRequest(`/portal/admin/refund-requests/${rejectRow.id}/reject`, token, {
        method: 'POST', body: JSON.stringify({ reason: values.reason }),
      });
      message.success('已驳回退款申请');
      setRejectRow(null); rejectForm.resetFields(); load();
    } catch (e: any) { onError(e.message || '操作失败'); }
  };

  const columns = [
    { title: '退款单号', dataIndex: 'requestNo', width: 200 },
    { title: '客户', dataIndex: 'customerName', width: 130, render: (v: string) => v || '—' },
    { title: '推广账户', dataIndex: 'promotionAccountName', width: 170, render: (v: string) => v || '—' },
    { title: '申请退款(账户币)', dataIndex: 'amountLabel', width: 140, render: (v: string) => <b>{v === '全退' ? '全退' : `¥${v}`}</b> },
    { title: '资金类型', dataIndex: 'fundType', width: 90, render: (v: string) => <Tag color={v === 'PUBLIC' ? 'blue' : 'green'}>{v === 'PUBLIC' ? '对公' : '对私'}</Tag> },
    { title: '账户余额', dataIndex: 'promotionAccountBalance', width: 110, render: (v: string) => v ? `¥${v}` : '—' },
    { title: '申请时间', dataIndex: 'createdAt', width: 160, render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '—' },
    { title: '备注', dataIndex: 'remark', ellipsis: true, render: (v: string) => v || '—' },
    {
      title: '操作', key: 'action', width: 150, fixed: 'right' as const,
      render: (_: any, row: Row) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openApprove(row)}>通过</Button>
          <Button type="link" size="small" danger onClick={() => { setRejectRow(row); rejectForm.resetFields(); }}>驳回</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title={`退款审批（待处理 ${total} 条）`} extra={<Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>}>
      <Typography.Paragraph type="secondary">
        通过后将按客户返点换算现金退回客户钱包（对公/对私），并同步扣减推广账户余额。
      </Typography.Paragraph>
      <Table rowKey="id" loading={loading} dataSource={data} columns={columns} scroll={{ x: 1300 }}
        pagination={{ pageSize: 15, showTotal: (t) => `共 ${t} 条` }} />

      <Modal title={`通过退款：${approveRow?.requestNo || ''}`} open={Boolean(approveRow)}
        onCancel={() => setApproveRow(null)} onOk={() => form.submit()} okText="确认通过" cancelText="取消" destroyOnClose>
        <p>客户：{approveRow?.customerName}　推广账户：{approveRow?.promotionAccountName}</p>
        <p>账户余额：¥{approveRow?.promotionAccountBalance || '0.00'}　资金类型：{approveRow?.fundType === 'PUBLIC' ? '对公' : '对私'}</p>
        <Form form={form} layout="vertical" onFinish={submitApprove}>
          <Form.Item name="amount" label="实际退款金额（账户币）" rules={[{ required: true, message: '请输入实际退款金额' }]}>
            <InputNumber style={{ width: '100%' }} min={0.01} precision={2} placeholder="默认等于申请金额" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={`驳回退款：${rejectRow?.requestNo || ''}`} open={Boolean(rejectRow)}
        onCancel={() => setRejectRow(null)} onOk={() => rejectForm.submit()} okText="确认驳回" cancelText="取消" destroyOnClose>
        <Form form={rejectForm} layout="vertical" onFinish={submitReject}>
          <Form.Item name="reason" label="驳回原因" rules={[{ required: true, message: '请填写驳回原因' }]}>
            <Input.TextArea rows={3} maxLength={255} placeholder="请填写驳回原因" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
