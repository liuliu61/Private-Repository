'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { Button, Card, Select, Space, Table, Tabs, Tag, Typography } from 'antd';
import RebatePolicyPanel from '../customers/rebate-policy-panel';

type Customer = { id: string; name: string; customerCode: string };
type Record_ = { id: string; customer?: { id: string; name: string; customerCode: string }; rebateRule?: { id: string; name: string }; account?: { id: string; name: string; accountCode: string }; sourceAmount: string; rebateRate: string; paymentAmount: string; rebateAmount: string; creditAmount: string; status: string; createdAt: string; confirmedAt?: string };

const statusLabels: Record<string, string> = { PENDING_CONFIRMATION: '待确认', CONFIRMED: '已确认', CANCELLED: '已取消' };
const statusColors: Record<string, string> = { PENDING_CONFIRMATION: 'orange', CONFIRMED: 'green', CANCELLED: 'default' };

export default function RebateRecordPanel({ token, customers, perm, onError }: { token: string; customers: Customer[]; perm: { canApprove: boolean; canConfirm: boolean }; onError: (message: string) => void }) {
  const [rows, setRows] = useState<Record_[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<string | undefined>();
  const [customerId, setCustomerId] = useState<string | undefined>();

  async function load(nextPage = page) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage), pageSize: '20' });
      if (status) params.set('status', status);
      if (customerId) params.set('customerId', customerId);
      const result = await apiRequest<{ items: Record_[]; total: number }>(`/rebates?${params.toString()}`, token);
      setRows(result.items); setTotal(result.total); setPage(nextPage);
    } catch (error) { onError(error instanceof Error ? error.message : '返点记录查询失败'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(1); }, [token, status, customerId]);

  async function confirm(row: Record_) {
    try { await apiRequest(`/rebates/${row.id}/confirm`, token, { method: 'POST' }); await load(page); }
    catch (error) { onError(error instanceof Error ? error.message : '确认返点失败'); }
  }

  return <Tabs items={[
    { key: 'records', label: '返点记录', children: <Card><Typography.Paragraph type="secondary">返点记录在「推广账户充值」选择返点规则后自动生成，需在此确认后才会计入资金流水。</Typography.Paragraph>
      <Space style={{ marginBottom: 16 }}>
        <Select allowClear placeholder="客户" style={{ width: 220 }} showSearch optionFilterProp="label" value={customerId} onChange={setCustomerId} options={customers.map((item) => ({ value: item.id, label: `${item.name}（${item.customerCode}）` }))} />
        <Select allowClear placeholder="状态" style={{ width: 140 }} value={status} onChange={setStatus} options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))} />
        <Button onClick={() => void load(page)}>刷新</Button>
      </Space>
      <Table rowKey="id" loading={loading} dataSource={rows} scroll={{ x: 1100 }} pagination={{ current: page, pageSize: 20, total, onChange: (next) => void load(next) }} columns={[
        { title: '客户', width: 160, render: (_: unknown, row: Record_) => row.customer?.name || '-' },
        { title: '返点规则', width: 160, render: (_: unknown, row: Record_) => row.rebateRule?.name || '-' },
        { title: '资金账户', width: 150, render: (_: unknown, row: Record_) => row.account ? `${row.account.name}（${row.account.accountCode}）` : '-' },
        { title: '计算金额', dataIndex: 'sourceAmount', width: 110 },
        { title: '返点比例', dataIndex: 'rebateRate', width: 100, render: (value: string) => `${value}%` },
        { title: '打款金额', dataIndex: 'paymentAmount', width: 110 },
        { title: '返点金额', dataIndex: 'rebateAmount', width: 110 },
        { title: '赠送金额', dataIndex: 'creditAmount', width: 110 },
        { title: '状态', dataIndex: 'status', width: 100, render: (value: string) => <Tag color={statusColors[value]}>{statusLabels[value] || value}</Tag> },
        { title: '创建时间', dataIndex: 'createdAt', width: 160, render: (value: string) => value ? new Date(value).toLocaleString('zh-CN') : '-' },
        { title: '操作', width: 100, render: (_: unknown, row: Record_) => row.status === 'PENDING_CONFIRMATION' && (perm.canApprove || perm.canConfirm) ? <Button type="link" onClick={() => void confirm(row)}>确认</Button> : null },
      ]} />
    </Card> },
    { key: 'policies', label: '返点政策', children: <RebatePolicyPanel token={token} customers={customers} onError={onError} /> },
  ]} />;
}
