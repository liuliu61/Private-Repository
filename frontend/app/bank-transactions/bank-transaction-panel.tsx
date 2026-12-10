'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { Button, Card, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { UploadOutlined } from '@ant-design/icons';

type Account = { id: string; name: string; accountCode: string };
type Customer = { id: string; name: string; customerCode: string };
type Bank = {
  id: string;
  transactionNo: string;
  externalTransactionId?: string;
  direction: string;
  amount: string;
  occurredAt: string;
  bookedAt?: string;
  status: string;
  counterpartyName?: string;
  counterpartyAccount?: string;
  summary?: string;
  remark?: string;
  account?: { id: string; name: string; accountCode: string };
  matchedCustomer?: { id: string; name: string };
  receiveRecord?: { id: string; receiveNo: string; status: string };
};

const statusLabels: Record<string, string> = { CONFIRMING: '确认中', UNPROCESSED: '未处理', MATCHED: '已匹配', RECEIPT_CREATED: '已生成收款单', RECEIPT_CONFIRMED: '已确认到账', IGNORED: '已忽略' };
const statusColors: Record<string, string> = { CONFIRMING: 'default', UNPROCESSED: 'orange', MATCHED: 'blue', RECEIPT_CREATED: 'processing', RECEIPT_CONFIRMED: 'green', IGNORED: 'default' };

export default function BankTransactionPanel({ token, accounts, customers, perm, onError }: { token: string; accounts: Account[]; customers: Customer[]; perm: { canCreate: boolean; canEdit: boolean; canApprove: boolean; canConfirm: boolean }; onError: (message: string) => void }) {
  const [rows, setRows] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterForm] = Form.useForm();
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importForm] = Form.useForm();
  const [matchRow, setMatchRow] = useState<Bank | null>(null);
  const [matchForm] = Form.useForm();

  async function load(nextPage = page, nextFilters = filters) {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage), pageSize: '20' });
      Object.entries(nextFilters).forEach(([key, value]) => { if (value) params.set(key, value); });
      const result = await apiRequest<{ items: Bank[]; total: number }>(`/bank-transactions?${params.toString()}`, token);
      setRows(result.items); setTotal(result.total); setPage(nextPage);
    } catch (error) { onError(error instanceof Error ? error.message : '银行流水查询失败'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(1, {}); }, [token]);

  function submit(values: any) {
    const next: Record<string, string> = { accountId: values.accountId || '', status: values.status || '', direction: values.direction || '', keyword: values.keyword || '' };
    if (values.dates?.[0]) next.startDate = values.dates[0].startOf('day').toISOString();
    if (values.dates?.[1]) next.endDate = values.dates[1].add(1, 'day').startOf('day').toISOString();
    setFilters(next); void load(1, next);
  }

  async function action(row: Bank, name: 'confirm' | 'unmatch') {
    try { await apiRequest(`/bank-transactions/${row.id}/${name}`, token, { method: 'POST' }); await load(page); }
    catch (error) { onError(error instanceof Error ? error.message : '操作失败'); }
  }

  async function match(values: { customerId: string }) {
    if (!matchRow) return;
    try { await apiRequest(`/bank-transactions/${matchRow.id}/match`, token, { method: 'POST', body: JSON.stringify(values) }); setMatchRow(null); matchForm.resetFields(); await load(page); }
    catch (error) { onError(error instanceof Error ? error.message : '匹配客户失败'); }
  }

  async function importRows(values: { accountId: string; content: string }) {
    const lines = values.content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) { onError('请粘贴至少一行流水'); return; }
    const items = lines.map((line, index) => {
      const parts = line.split(/[,，\t]/).map((part) => part.trim());
      const [occurredAt, directionText, amount, counterpartyName, counterpartyAccount, summary] = parts;
      if (!occurredAt || !amount) throw new Error(`第 ${index + 1} 行格式不正确：时间,方向,金额,对手名称,对手账号,摘要`);
      const direction = /支出|付款|OUT/i.test(directionText || '') ? 'EXPENSE' : 'INCOME';
      const parsed = new Date(occurredAt);
      if (Number.isNaN(parsed.getTime())) throw new Error(`第 ${index + 1} 行时间格式不正确，请使用 YYYY-MM-DD HH:mm:ss`);
      return { accountId: values.accountId, occurredAt: parsed.toISOString(), direction, amount, counterpartyName: counterpartyName || undefined, counterpartyAccount: counterpartyAccount || undefined, summary: summary || undefined, source: 'MANUAL', externalTransactionId: `${parsed.getTime()}-${index}-${amount}` };
    });
    setImporting(true);
    try { await apiRequest('/bank-transactions/import', token, { method: 'POST', body: JSON.stringify({ items }) }); setImportOpen(false); importForm.resetFields(); await load(1); }
    catch (error) { onError(error instanceof Error ? error.message : '导入银行流水失败'); }
    finally { setImporting(false); }
  }

  return <Card title="银行流水" extra={<Space><Button icon={<UploadOutlined />} disabled={!perm.canCreate} onClick={() => setImportOpen(true)}>导入流水</Button></Space>}>
    <Typography.Paragraph type="secondary">导入后可匹配客户并确认到账，系统会按银行流水生成收款单；确认到账后的收款单可在「客户打款记录」继续入账。</Typography.Paragraph>
    <Form form={filterForm} layout="inline" onFinish={submit} style={{ marginBottom: 16 }}>
      <Form.Item name="accountId"><Select allowClear placeholder="收款账户" style={{ width: 180 }} options={accounts.map((item) => ({ value: item.id, label: `${item.name}（${item.accountCode}）` }))} /></Form.Item>
      <Form.Item name="direction"><Select allowClear placeholder="方向" style={{ width: 110 }} options={[{ value: 'INCOME', label: '收入' }, { value: 'EXPENSE', label: '支出' }]} /></Form.Item>
      <Form.Item name="status"><Select allowClear placeholder="状态" style={{ width: 140 }} options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))} /></Form.Item>
      <Form.Item name="dates"><DatePicker.RangePicker format="YYYY-MM-DD" /></Form.Item>
      <Form.Item name="keyword"><Input allowClear placeholder="流水号/摘要" style={{ width: 170 }} /></Form.Item>
      <Button type="primary" htmlType="submit">查询</Button>
      <Button onClick={() => { filterForm.resetFields(); setFilters({}); void load(1, {}); }}>重置</Button>
    </Form>
    <Table rowKey="id" loading={loading} dataSource={rows} scroll={{ x: 1200 }} pagination={{ current: page, pageSize: 20, total, onChange: (next) => void load(next) }} columns={[
      { title: '流水号', dataIndex: 'transactionNo', width: 190 },
      { title: '收款账户', width: 150, render: (_: unknown, row: Bank) => row.account ? `${row.account.name}（${row.account.accountCode}）` : '-' },
      { title: '交易时间', dataIndex: 'occurredAt', width: 160, render: (value: string) => value ? new Date(value).toLocaleString('zh-CN') : '-' },
      { title: '方向', dataIndex: 'direction', width: 70, render: (value: string) => <Tag color={value === 'INCOME' ? 'green' : 'red'}>{value === 'INCOME' ? '收入' : '支出'}</Tag> },
      { title: '金额', dataIndex: 'amount', width: 110 },
      { title: '对方户名', dataIndex: 'counterpartyName', width: 160, render: (value: string) => value || '-' },
      { title: '摘要', dataIndex: 'summary', ellipsis: true, render: (value: string) => value || '-' },
      { title: '状态', dataIndex: 'status', width: 120, render: (value: string) => <Tag color={statusColors[value]}>{statusLabels[value] || value}</Tag> },
      { title: '匹配客户', width: 130, render: (_: unknown, row: Bank) => row.matchedCustomer?.name || '-' },
      { title: '收款单', width: 150, render: (_: unknown, row: Bank) => row.receiveRecord ? `${row.receiveRecord.receiveNo}（${row.receiveRecord.status}）` : '-' },
      { title: '操作', fixed: 'right' as const, width: 210, render: (_: unknown, row: Bank) => <Space size={0}>
        {perm.canEdit && !['RECEIPT_CONFIRMED', 'IGNORED'].includes(row.status) && <Button type="link" onClick={() => { setMatchRow(row); matchForm.setFieldsValue({ customerId: row.matchedCustomer?.id }); }}>匹配客户</Button>}
        {perm.canConfirm && row.direction === 'INCOME' && !['RECEIPT_CONFIRMED', 'IGNORED'].includes(row.status) && <Button type="link" onClick={() => void action(row, 'confirm')}>确认到账</Button>}
        {perm.canEdit && row.status === 'MATCHED' && <Button type="link" danger onClick={() => void action(row, 'unmatch')}>取消匹配</Button>}
      </Space> },
    ]} />
    <Modal title="导入银行流水" open={importOpen} onCancel={() => setImportOpen(false)} onOk={() => importForm.submit()} confirmLoading={importing} okText="导入" cancelText="取消" width={720}>
      <Form form={importForm} layout="vertical" onFinish={importRows}>
        <Form.Item name="accountId" label="收款账户" rules={[{ required: true, message: '请选择收款账户' }]}><Select options={accounts.map((item) => ({ value: item.id, label: `${item.name}（${item.accountCode}）` }))} /></Form.Item>
        <Form.Item name="content" label="流水内容" extra="每行一条，逗号或 Tab 分隔：交易时间,方向(收入/支出),金额,对方户名,对方账号,摘要" rules={[{ required: true, message: '请粘贴流水内容' }]}>
          <Input.TextArea rows={8} placeholder={'2026-12-10 09:30:00,收入,10000.00,某某公司,6222020000000000,货款'} />
        </Form.Item>
      </Form>
    </Modal>
    <Modal title="匹配客户" open={Boolean(matchRow)} onCancel={() => setMatchRow(null)} onOk={() => matchForm.submit()} okText="保存" cancelText="取消">
      <Form form={matchForm} layout="vertical" onFinish={match}><Form.Item name="customerId" label="客户" rules={[{ required: true, message: '请选择客户' }]}><Select showSearch optionFilterProp="label" options={customers.map((item) => ({ value: item.id, label: `${item.name}（${item.customerCode}）` }))} /></Form.Item></Form>
    </Modal>
  </Card>;
}
