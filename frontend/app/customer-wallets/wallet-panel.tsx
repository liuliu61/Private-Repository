'use client';

import { useEffect, useState } from 'react';
import useAutoRefresh from '../utils/useAutoRefresh';
import { apiRequest } from '../utils/api';
import { Button, Card, Descriptions, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { generateWalletAdjustNo, generateWalletOpeningNo, generateCommonBusinessNo } from '../utils/businessNo';
import { exportCsv } from '../utils/export';

type Customer = { id: string; name: string; customerCode: string };
type Wallet = { id: string; customerId: string; walletName: string; unit: string; cashBalance: string; cashBalancePublic: string; cashBalancePrivate: string; groupBalance: string; totalBalance: string; creditLimit: string; creditUsed: string; creditAvailable: string; advanceOutstanding: string; status: string; customer?: Customer };
type WalletTransaction = { id: string; transactionNo: string; businessType: string; businessNo?: string | null; changeAmount: string; balanceBefore: string; balanceAfter: string; operatorId: string; occurredAt: string; remark?: string | null };

const typeName: Record<string, string> = {
  OPENING_BALANCE: '期初余额',
  ADJUSTMENT_RED: '红冲',
  ADJUSTMENT_BLUE: '蓝补',
  MANUAL_ADJUSTMENT: '手工调整',
  PROMOTION_ACCOUNT_CREDIT: '推广账户充值',
  PROMOTION_ACCOUNT_REFUND: '推广账户退款',
  ADVANCE_REPAY: '垫款还款',
  ADVANCE_WAIVE: '垫款豁免',
  CREDIT_UPDATE: '授信变更',
  WALLET_OPEN: '钱包开户',
  CUSTOMER_CREDIT: '账户充值',
  FINANCIAL_ADJUST: '财务调整',
  RECEIPT: '收款',
  REFUND: '退款',
  ADJUSTMENT: '调整',
  OTHER: '其他',
};

const amountColor = (v: string) => v.startsWith('-') ? '#fb7185' : '#34d399';
const amountText = (v: string) => v.startsWith('-') ? v : `+${v}`;

export default function CustomerWalletPanel({ token, customers, onError }: { token: string; customers: Customer[]; onError: (message: string) => void }) {
  const [rows, setRows] = useState<Wallet[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<string>();
  const [selected, setSelected] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [actionType, setActionType] = useState<'opening' | 'adjust' | 'credit' | 'advance'>('opening');
  const [repayOpen, setRepayOpen] = useState(false);
  const [waiveOpen, setWaiveOpen] = useState(false);
  const [form] = Form.useForm();
  const [actionForm] = Form.useForm();
  const [repayForm] = Form.useForm();
  const [waiveForm] = Form.useForm();

  async function refresh() {
    setLoading(true);
    try {
      const query = selectedCustomer ? `&customerId=${selectedCustomer}` : '';
      const result = await apiRequest<{ items: Wallet[]; total: number }>(`/customer-wallets?page=1&pageSize=100${query}`, token);
      setRows(result.items); setTotal(result.total);
    } catch (error) { onError(error instanceof Error ? error.message : '客户钱包查询失败'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [token, selectedCustomer]);
  useAutoRefresh(() => { void refresh(); }, [token, selectedCustomer]);

  async function create(values: { customerId: string; walletName?: string }) {
    try { await apiRequest('/customer-wallets', token, { method: 'POST', body: JSON.stringify(values) }); setCreateOpen(false); form.resetFields(); await refresh(); }
    catch (error) { onError(error instanceof Error ? error.message : '客户钱包创建失败'); }
  }

  async function showDetail(wallet: Wallet) {
    try { const [detail, result] = await Promise.all([apiRequest<Wallet>(`/customer-wallets/${wallet.id}`, token), apiRequest<{ items: WalletTransaction[] }>(`/customer-wallets/${wallet.id}/transactions?page=1&pageSize=20`, token)]); setSelected(detail); setTransactions(result.items); }
    catch (error) { onError(error instanceof Error ? error.message : '钱包详情查询失败'); }
  }

  async function submitAction(values: Record<string, string>) {
    if (!selected) return;
    const path = actionType === 'opening' ? 'opening-balance' : actionType === 'adjust' ? 'adjust' : actionType;
    const body = actionType === 'adjust' ? { ...values, type: values.type || 'MANUAL_ADJUSTMENT' } : values;
    try { await apiRequest(`/customer-wallets/${selected.id}/${path}`, token, { method: 'POST', body: JSON.stringify(body) }); setActionOpen(false); actionForm.resetFields(); await showDetail(selected); await refresh(); }
    catch (error) { onError(error instanceof Error ? error.message : '钱包操作失败'); }
  }

  const openAction = (wallet: Wallet, type: 'opening' | 'adjust' | 'credit' | 'advance') => {
    setSelected(wallet);
    setActionType(type);
    actionForm.resetFields();
    // 自动生成业务单号
    const businessNo = type === 'opening' ? generateWalletOpeningNo() : type === 'adjust' ? generateWalletAdjustNo() : generateCommonBusinessNo();
    actionForm.setFieldsValue({ businessNo, fundType: 'PRIVATE' });
    setActionOpen(true);
  };

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameForm] = Form.useForm();

  const openRename = (wallet: Wallet) => {
    setSelected(wallet);
    renameForm.resetFields();
    renameForm.setFieldsValue({ walletName: wallet.walletName });
    setRenameOpen(true);
  };

  async function submitRename(values: { walletName: string }) {
    if (!selected) return;
    try {
      await apiRequest(`/customer-wallets/${selected.id}`, token, { method: 'PATCH', body: JSON.stringify(values) });
      setRenameOpen(false); renameForm.resetFields();
      await refresh();
    } catch (error) { onError(error instanceof Error ? error.message : '钱包名称修改失败'); }
  }

  const openRepay = (wallet: Wallet) => {
    setSelected(wallet);
    repayForm.resetFields();
    repayForm.setFieldsValue({ amount: wallet.advanceOutstanding, businessNo: generateCommonBusinessNo() });
    setRepayOpen(true);
  };

  async function submitRepay(values: Record<string, string>) {
    if (!selected) return;
    try {
      await apiRequest(`/customer-wallets/${selected.id}/advance/repay`, token, { method: 'POST', body: JSON.stringify(values) });
      setRepayOpen(false); repayForm.resetFields();
      await showDetail(selected); await refresh();
    } catch (error) { onError(error instanceof Error ? error.message : '垫款还款失败'); }
  }

  const openWaive = (wallet: Wallet) => {
    setSelected(wallet);
    waiveForm.resetFields();
    waiveForm.setFieldsValue({ amount: wallet.advanceOutstanding, businessNo: generateCommonBusinessNo() });
    setWaiveOpen(true);
  };

  async function submitWaive(values: Record<string, string>) {
    if (!selected) return;
    try {
      await apiRequest(`/customer-wallets/${selected.id}/advance/waive`, token, { method: 'POST', body: JSON.stringify(values) });
      setWaiveOpen(false); waiveForm.resetFields();
      await showDetail(selected); await refresh();
    } catch (error) { onError(error instanceof Error ? error.message : '垫款豁免失败'); }
  }

  async function cancelCredit(wallet: Wallet) {
    try {
      await apiRequest(`/customer-wallets/${wallet.id}/credit`, token, { method: 'POST', body: JSON.stringify({ creditLimit: '0', creditUsed: '0' }) });
      await refresh();
    } catch (error) { onError(error instanceof Error ? error.message : '取消授信失败'); }
  }
  return <Card title="客户钱包" extra={<Space><Select allowClear value={selectedCustomer} onChange={setSelectedCustomer} placeholder="筛选客户" style={{ width: 180 }} options={customers.map((item) => ({ value: item.id, label: `${item.name}（${item.customerCode}）` }))} /><Button icon={<DownloadOutlined />} onClick={() => exportCsv(`客户钱包_${new Date().toISOString().slice(0, 10)}`, [
    { key: 'customerName', title: '客户名称' },
    { key: 'walletName', title: '钱包名称' },
    { key: 'unit', title: '单位' },
    { key: 'totalBalance', title: '总余额' },
    { key: 'cashBalance', title: '现金余额' },
    { key: 'cashBalancePublic', title: '对公余额' },
    { key: 'cashBalancePrivate', title: '对私余额' },
    { key: 'groupBalance', title: '集团余额' },
    { key: 'advanceOutstanding', title: '垫款未还' },
    { key: 'creditLimit', title: '授信额度' },
    { key: 'creditAvailable', title: '授信余额' },
    { key: 'statusLabel', title: '状态' },
  ], rows.map((row) => ({ ...row, customerName: row.customer?.name || customers.find((item) => item.id === row.customerId)?.name || row.customerId, statusLabel: row.status === 'ACTIVE' ? '正常' : '停用' })))}>导出</Button><Button type="primary" onClick={() => setCreateOpen(true)}>创建钱包</Button></Space>} loading={loading}>
    <Table rowKey="id" dataSource={rows} scroll={{ x: 1200 }} pagination={{ current: 1, pageSize: 20, total, showSizeChanger: false }} columns={[
      { title: '客户名称', width: 140, render: (_: unknown, row: Wallet) => row.customer?.name || customers.find((item) => item.id === row.customerId)?.name || row.customerId },
      { title: '钱包名称', dataIndex: 'walletName', width: 140 },
      { title: '单位', dataIndex: 'unit', width: 70 },
      { title: '总余额', dataIndex: 'totalBalance', width: 110, render: (v: string) => <span style={{ fontWeight: 700, color: '#6ea8ff' }}>{v}</span> },
      { title: '现金余额', dataIndex: 'cashBalance', width: 100 },{ title: '对公余额', dataIndex: 'cashBalancePublic', width: 100 },{ title: '对私余额', dataIndex: 'cashBalancePrivate', width: 100 },
      { title: '集团余额', dataIndex: 'groupBalance', width: 100 },
      { title: '垫款未还', dataIndex: 'advanceOutstanding', width: 100, render: (v: string) => <span style={{ color: Number(v) > 0 ? '#fb7185' : undefined, fontWeight: 600 }}>{v}</span> },
      { title: '授信额度', dataIndex: 'creditLimit', width: 100 },
      { title: '授信余额', dataIndex: 'creditAvailable', width: 100, render: (v: string) => <span style={{ color: '#34d399', fontWeight: 600 }}>{v}</span> },
      { title: '状态', dataIndex: 'status', width: 80, render: (value: string) => <Tag color={value === 'ACTIVE' ? 'green' : 'default'}>{value === 'ACTIVE' ? '正常' : '停用'}</Tag> },
      { title: '操作', width: 220, fixed: 'right', render: (_: unknown, row: Wallet) => <Space size={4} wrap><Button type="link" size="small" onClick={() => void showDetail(row)}>详情</Button><Button type="link" size="small" onClick={() => openRename(row)}>编辑</Button><Button type="link" size="small" onClick={() => openAction(row, 'opening')}>期初</Button><Button type="link" size="small" onClick={() => openAction(row, 'adjust')}>调整</Button><Button type="link" size="small" onClick={() => openAction(row, 'credit')}>授信</Button><Button type="link" size="small" onClick={() => openAction(row, 'advance')}>垫款</Button></Space> },
    ]} />
    <Modal title="创建客户钱包" open={createOpen} onCancel={() => setCreateOpen(false)} onOk={() => form.submit()} okText="保存" cancelText="取消"><Form form={form} layout="vertical" onFinish={create}><Form.Item name="customerId" label="客户" rules={[{ required: true, message: '请选择客户' }]}><Select options={customers.map((item) => ({ value: item.id, label: `${item.name}（${item.customerCode}）` }))} placeholder="请选择客户" /></Form.Item><Form.Item name="walletName" label="钱包名称"><Input maxLength={100} placeholder="默认使用客户名称加钱包" /></Form.Item></Form></Modal>
    <Modal title="钱包详情" open={Boolean(selected) && !actionOpen} onCancel={() => setSelected(null)} footer={null} width={1000}>{selected && <>
      <Descriptions bordered column={3} size="small" className="wallet-detail-desc">
        <Descriptions.Item label="客户">{selected.customer?.name || selected.customerId}</Descriptions.Item>
        <Descriptions.Item label="单位">{selected.unit}</Descriptions.Item>
        <Descriptions.Item label="状态"><Tag color={selected.status === 'ACTIVE' ? 'green' : 'default'}>{selected.status === 'ACTIVE' ? '正常' : '停用'}</Tag></Descriptions.Item>
        <Descriptions.Item label="总余额"><span style={{ fontWeight: 700, color: '#6ea8ff', fontSize: 15 }}>{selected.totalBalance}</span></Descriptions.Item>
        <Descriptions.Item label="现金余额">{selected.cashBalance}</Descriptions.Item>
        <Descriptions.Item label="集团余额">{selected.groupBalance}</Descriptions.Item>
        <Descriptions.Item label="授信额度">{selected.creditLimit}</Descriptions.Item>
        <Descriptions.Item label="授信已使用">{selected.creditUsed}</Descriptions.Item>
        <Descriptions.Item label="授信余额"><span style={{ color: '#34d399', fontWeight: 600 }}>{selected.creditAvailable}</span></Descriptions.Item>
        <Descriptions.Item label="垫款未还"><span style={{ color: Number(selected.advanceOutstanding) > 0 ? '#fb7185' : undefined, fontWeight: 600 }}>{selected.advanceOutstanding}</span></Descriptions.Item>
      </Descriptions>
      <div style={{ marginTop: 16, marginBottom: 8, fontWeight: 600, color: 'var(--text-1)' }}>流水记录</div>
      <Table rowKey="id" size="small" pagination={false} dataSource={transactions} scroll={{ x: 900 }} columns={[
        { title: '流水号', dataIndex: 'transactionNo', width: 180 },
        { title: '类型', dataIndex: 'businessType', width: 120, render: (value: string) => <Tag color="blue">{typeName[value] || value}</Tag> },
        { title: '业务单号', dataIndex: 'businessNo', width: 160, render: (v: string) => v || '-' },
        { title: '变动金额', dataIndex: 'changeAmount', width: 110, render: (v: string) => <span style={{ color: amountColor(v), fontWeight: 700 }}>{amountText(v)}</span> },
        { title: '变动前', dataIndex: 'balanceBefore', width: 100 },
        { title: '变动后', dataIndex: 'balanceAfter', width: 100 },
        { title: '操作时间', dataIndex: 'occurredAt', width: 160, render: (value: string) => new Date(value).toLocaleString('zh-CN') },
        { title: '备注', dataIndex: 'remark', width: 150, ellipsis: true, render: (v: string) => v || '-' },
      ]} />
    </>}</Modal>
    <Modal title={actionType === 'opening' ? '录入期初余额' : actionType === 'adjust' ? '钱包调整' : actionType === 'credit' ? '修改授信' : '修改垫款'} open={actionOpen} onCancel={() => setActionOpen(false)} footer={[
      actionType === 'credit' && Number(selected?.creditLimit) > 0 && <Button key="cancelCredit" danger onClick={() => { void cancelCredit(selected as Wallet); setActionOpen(false); }}>取消授信</Button>,
      actionType === 'advance' && Number(selected?.advanceOutstanding) > 0 && <Button key="repay" type="primary" onClick={() => { openRepay(selected as Wallet); setActionOpen(false); }}>还款</Button>,
      actionType === 'advance' && Number(selected?.advanceOutstanding) > 0 && <Button key="waive" style={{ color: '#fbbf24', borderColor: '#fbbf24' }} onClick={() => { openWaive(selected as Wallet); setActionOpen(false); }}>豁免</Button>,
      <Button key="cancel" onClick={() => setActionOpen(false)}>取消</Button>,
      <Button key="submit" type="primary" onClick={() => void actionForm.submit()}>提交</Button>,
    ]}><Form form={actionForm} layout="vertical" onFinish={submitAction}>{actionType === 'adjust' && <><Form.Item name="type" label="调整类型" initialValue="MANUAL_ADJUSTMENT"><Select options={[{ value: 'ADJUSTMENT_RED', label: '红冲（减少）' }, { value: 'ADJUSTMENT_BLUE', label: '蓝补（增加）' }, { value: 'MANUAL_ADJUSTMENT', label: '手工调整' }]} /></Form.Item><Form.Item name="direction" label="手工调整方向"><Select allowClear options={[{ value: 'INCOME', label: '增加' }, { value: 'EXPENSE', label: '减少' }]} /></Form.Item></>}{actionType === 'credit' && <><Form.Item name="creditLimit" label="授信额度"><Input placeholder="例如 10000.00" /></Form.Item><Form.Item name="creditUsed" label="授信已使用"><Input placeholder="可选" /></Form.Item></>}{actionType !== 'credit' && actionType !== 'advance' && <Form.Item name="fundType" label="资金类型" initialValue="PRIVATE"><Select options={[{ value: 'PRIVATE', label: '对私' }, { value: 'PUBLIC', label: '对公' }]} /></Form.Item>}{actionType === 'advance' ? <Form.Item name="advanceOutstanding" label="垫款未还" rules={[{ required: true, message: '请输入垫款金额' }]}><Input /></Form.Item> : actionType !== 'credit' && <Form.Item name="amount" label="金额" rules={[{ required: true, message: '请输入金额' }]}><Input placeholder="最多两位小数" /></Form.Item>}<Form.Item name="businessNo" label="业务单号"><Input maxLength={100} disabled /></Form.Item><Form.Item name="idempotencyKey" label="幂等键"><Input maxLength={100} placeholder="重复提交时保持一致" /></Form.Item><Form.Item name="remark" label="备注"><Input.TextArea maxLength={255} /></Form.Item></Form></Modal><Modal title="编辑钱包名称" open={renameOpen} onCancel={() => setRenameOpen(false)} footer={[
    <Button key="cancel" onClick={() => setRenameOpen(false)}>取消</Button>,
    <Button key="ok" type="primary" onClick={() => renameForm.submit()}>保存</Button>,
  ]}><Form form={renameForm} layout="vertical" onFinish={submitRename}><Form.Item name="walletName" label="钱包名称" rules={[{ required: true, message: '请输入钱包名称' }]}><Input maxLength={100} /></Form.Item></Form></Modal>
    <Modal title="垫款还款" open={repayOpen} onCancel={() => setRepayOpen(false)} onOk={() => repayForm.submit()} okText="确认还款" cancelText="取消" width={480}>
      <Form form={repayForm} layout="vertical" onFinish={submitRepay}>
        <div style={{ background: 'rgba(52,211,153,0.12)', border: '1px solid #34d399', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
          还款将从客户钱包余额中扣除，并减少垫款未还金额。
        </div>
        <Form.Item name="amount" label="还款金额" rules={[{ required: true, message: '请输入还款金额' }]}>
          <Input placeholder="最多两位小数" />
        </Form.Item>
        <Form.Item name="businessNo" label="业务单号">
          <Input maxLength={100} disabled />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea maxLength={255} placeholder="可选" />
        </Form.Item>
      </Form>
    </Modal>
    <Modal title="垫款豁免" open={waiveOpen} onCancel={() => setWaiveOpen(false)} onOk={() => waiveForm.submit()} okText="确认豁免" cancelText="取消" width={480}>
      <Form form={waiveForm} layout="vertical" onFinish={submitWaive}>
        <div style={{ background: 'rgba(251,191,36,0.14)', border: '1px solid rgba(251,191,36,0.4)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13 }}>
          豁免将减少垫款未还金额，但不扣减客户钱包余额（公司主动免除）。
        </div>
        <Form.Item name="amount" label="豁免金额" rules={[{ required: true, message: '请输入豁免金额' }]}>
          <Input placeholder="最多两位小数" />
        </Form.Item>
        <Form.Item name="reason" label="豁免原因" rules={[{ required: true, message: '请填写豁免原因' }]}>
          <Input.TextArea maxLength={255} placeholder="例如：客户合作终止、坏账核销等" />
        </Form.Item>
        <Form.Item name="businessNo" label="业务单号">
          <Input maxLength={100} disabled />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input.TextArea maxLength={255} placeholder="可选" />
        </Form.Item>
      </Form>
    </Modal>
  </Card>;
}
