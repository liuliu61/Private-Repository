'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import useAutoRefresh from '../utils/useAutoRefresh';
import { apiRequest } from '../utils/api';
import { Alert, Button, Card, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Tooltip, Typography } from 'antd';
import dayjs from 'dayjs';
import { SyncOutlined } from '@ant-design/icons';


type Customer = { id: string; name: string; customerCode: string };
type AdSubject = { id: string; name: string; subjectId?: string };
type AdAccount = { id: string; name: string; accountId?: string; adSubjectId?: string; subjectId?: string };
type Policy = {
  id: string; policyId: string; customerId: string; version: number;
  subjectId: string | null; accountId: string | null; dimension: 'customer' | 'subject' | 'account';
  rebateType: 'FIXED_ADD' | 'PRIVATE_DIVIDE';
  calculationMode: 'CASH_TO_CREDIT' | 'CREDIT_TO_CASH';
  rate: string; effectiveFrom: string; effectiveTo: string | null;
  status: string; policyStatus: string; createdAt: string; createdBy: string | null; remark: string | null;
};

function formatType(type: Policy['rebateType']) { return type === 'FIXED_ADD' ? '对公返点' : '私返客户政策'; }
function formatMode(mode: Policy['calculationMode']) { return mode === 'CASH_TO_CREDIT' ? '人民币 → 账户币' : '账户币 → 人民币'; }
function formatTime(value: string | null) { return value ? new Date(value).toLocaleString('zh-CN') : '长期有效'; }
function formatDimension(dim: Policy['dimension']) {
  if (dim === 'account') return <Tag color="purple">账户维度</Tag>;
  if (dim === 'subject') return <Tag color="blue">主体维度</Tag>;
  return <Tag color="green">客户维度</Tag>;
}
function toInputValue(value: string | null | undefined) {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function nowInputValue() {
  return toInputValue(new Date().toISOString());
}
/** 统一用 AntD 日期面板，样式与「消耗分析」一致；表单内仍存 ISO 字符串 */
const dateFieldProps = {
  getValueProps: (value: string | null | undefined) => ({ value: value ? dayjs(value) : null }),
  normalize: (value: any) => (value ? value.toISOString() : null),
};
const datePickerNode = (placeholder: string) => (
  <DatePicker
    showTime={{ format: 'HH:mm' }}
    format="YYYY年MM月DD日 HH:mm"
    placeholder={placeholder}
    style={{ width: '100%' }}
  />
);

export default function RebatePolicyPanel({ token, customers: propCustomers, onError }: { token: string; customers: Customer[]; onError: (message: string) => void }) {
  const [customerId, setCustomerId] = useState<string>();
  const [dimension, setDimension] = useState<'customer' | 'subject' | 'account'>('customer');
  const [subjectId, setSubjectId] = useState<string>();
  const [accountId, setAccountId] = useState<string>();
  const [history, setHistory] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Policy | null>(null);
  const [localCustomers, setLocalCustomers] = useState<Customer[]>(propCustomers);
  const [subjects, setSubjects] = useState<AdSubject[]>([]);
  const [accounts, setAccounts] = useState<AdAccount[]>([]);
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();

  useEffect(() => {
    async function loadCustomers() {
      try {
        const res = await apiRequest<{ items: Customer[] } | Customer[]>('/customers?page=1&pageSize=100', token);
        const list = Array.isArray(res) ? res : (res.items || []);
        setLocalCustomers(list);
      } catch { /* 加载失败时用 props 里的 */ }
    }
    void loadCustomers();
  }, [token]);

  const customers = localCustomers.length > 0 ? localCustomers : propCustomers;

  useEffect(() => { if (!customerId && customers[0]) setCustomerId(customers[0].id); }, [customerId, customers]);
  useAutoRefresh(() => { if (!token) return; apiRequest<any>('/ad-accounts?page=1&pageSize=100', token).then((res: any) => { const list = Array.isArray(res) ? res : (res.items || []); setAccounts(list); }).catch(() => {}); }, [token]);

  const [syncing, setSyncing] = useState(false);
  const [syncTip, setSyncTip] = useState<string>();

  // 广告主体 / 广告账户：同一套数据源，一起刷新
  const loadAdAssets = useCallback(async () => {
    try {
      const [subjectRes, accountRes] = await Promise.all([
        apiRequest<{ items: AdSubject[] } | AdSubject[]>('/ad-subjects?page=1&pageSize=100', token),
        apiRequest<{ items: AdAccount[] } | AdAccount[]>('/ad-accounts?page=1&pageSize=100', token),
      ]);
      setSubjects(Array.isArray(subjectRes) ? subjectRes : (subjectRes.items || []));
      setAccounts(Array.isArray(accountRes) ? accountRes : (accountRes.items || []));
    } catch {
      setSubjects([]); setAccounts([]);
    }
  }, [token]);

  useEffect(() => { void loadAdAssets(); }, [loadAdAssets]);

  // 该客户在「推广账户」里的账户，同步成广告主体 / 广告账户
  async function syncFromPromotion() {
    if (!customerId) return;
    setSyncing(true);
    try {
      const res = await apiRequest<{ total: number; createdSubjects: number; createdAccounts: number }>(
        `/customers/${customerId}/ad-assets/sync-from-promotion`, token, { method: 'POST' },
      );
      if (!res.total) {
        setSyncTip(undefined);
        onError('该客户在「推广账户」里还没有账户，请先到 客户中心 → 推广账户 新增');
      } else {
        setSyncTip(`已同步 ${res.total} 个推广账户：新主体 ${res.createdSubjects} 个、新广告账户 ${res.createdAccounts} 个`);
        await loadAdAssets();
      }
    } catch (error) {
      onError(error instanceof Error ? `同步失败：${error.message}` : '同步失败');
    } finally { setSyncing(false); }
  }

  const filteredAccounts = useMemo(() => {
    const accountSubject = (a: AdAccount) => a.subjectId || a.adSubjectId;
    const scoped = customerId ? accounts.filter((a: AdAccount & { customerId?: string }) => !a.customerId || a.customerId === customerId) : accounts;
    if (!subjectId) return scoped;
    return scoped.filter((a) => accountSubject(a) === subjectId);
  }, [accounts, subjectId, customerId]);

  async function refresh(id = customerId) {
    if (!id) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: '1', pageSize: '100', allDimensions: 'true' });
      const rows = await apiRequest<{ items: Policy[] }>(`/customers/${id}/rebate-policies?${params.toString()}`, token);
      setHistory(rows.items);
    } catch (error) { onError(error instanceof Error ? error.message : '返点政策查询失败'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [customerId, dimension, subjectId, accountId]);

  const selectedCustomer = useMemo(() => customers.find((item) => item.id === customerId), [customers, customerId]);
  const selectedSubject = useMemo(() => subjects.find((s) => s.id === subjectId), [subjects, subjectId]);
  const selectedAccount = useMemo(() => accounts.find((a) => a.id === accountId), [accounts, accountId]);

  // 当前维度的有效政策：对公、私返各取一条
  const currentPolicies = useMemo(() => {
    const now = Date.now();
    const inDimension = history.filter((row) => {
      if (row.status !== 'ACTIVE' || row.policyStatus !== 'ACTIVE') return false;
      if (dimension === 'customer') return !row.subjectId && !row.accountId;
      if (dimension === 'subject') return row.subjectId === subjectId && !row.accountId;
      return row.accountId === accountId;
    });
    const pick = (type: Policy['rebateType']) => inDimension
      .filter((row) => row.rebateType === type)
      .filter((row) => new Date(row.effectiveFrom).getTime() <= now && (!row.effectiveTo || new Date(row.effectiveTo).getTime() >= now))
      .sort((a, b) => b.version - a.version)[0];
    return { FIXED_ADD: pick('FIXED_ADD'), PRIVATE_DIVIDE: pick('PRIVATE_DIVIDE') };
  }, [history, dimension, subjectId, accountId]);

  function buildDimensionFields() {
    const body: Record<string, unknown> = {};
    if (dimension === 'subject' && subjectId) body.subjectId = subjectId;
    if (dimension === 'account') {
      if (subjectId) body.subjectId = subjectId;
      if (accountId) body.accountId = accountId;
    }
    return body;
  }

  async function createPolicies(values: {
    ratePublic: string; modePublic: Policy['calculationMode'];
    ratePrivate: string; modePrivate: Policy['calculationMode'];
    effectiveFrom: string; effectiveTo?: string; remark?: string;
  }) {
    if (!customerId) return;
    const base = {
      ...buildDimensionFields(),
      effectiveFrom: new Date(values.effectiveFrom).toISOString(),
      effectiveTo: values.effectiveTo ? new Date(values.effectiveTo).toISOString() : undefined,
      remark: values.remark,
    };
    const items: Array<{ rebateType: Policy['rebateType']; rate: string; calculationMode: Policy['calculationMode'] }> = [
      { rebateType: 'FIXED_ADD', rate: String(values.ratePublic).trim(), calculationMode: values.modePublic },
      { rebateType: 'PRIVATE_DIVIDE', rate: String(values.ratePrivate).trim(), calculationMode: values.modePrivate },
    ];
    try {
      for (const item of items) {
        await apiRequest(`/customers/${customerId}/rebate-policies`, token, {
          method: 'POST',
          body: JSON.stringify({ ...base, ...item }),
        });
      }
      setModalOpen(false); form.resetFields(); await refresh();
    } catch (error) {
      await refresh();
      onError(error instanceof Error ? `保存失败：${error.message}` : '返点政策保存失败');
    }
  }

  function openEdit(row: Policy) {
    setEditing(row);
    editForm.setFieldsValue({
      rate: row.rate,
      calculationMode: row.calculationMode,
      effectiveFrom: toInputValue(row.effectiveFrom),
      effectiveTo: toInputValue(row.effectiveTo),
      remark: row.remark || '',
    });
  }

  async function updatePolicy(values: { rate: string; calculationMode: Policy['calculationMode']; effectiveFrom: string; effectiveTo?: string; remark?: string }) {
    if (!customerId || !editing) return;
    try {
      await apiRequest(`/customers/${customerId}/rebate-policies/versions/${editing.id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          rate: String(values.rate).trim(),
          calculationMode: values.calculationMode,
          effectiveFrom: new Date(values.effectiveFrom).toISOString(),
          effectiveTo: values.effectiveTo ? new Date(values.effectiveTo).toISOString() : null,
          remark: values.remark ?? '',
        }),
      });
      setEditing(null); editForm.resetFields(); await refresh();
    } catch (error) { onError(error instanceof Error ? error.message : '返点政策修改失败'); }
  }

  async function deletePolicy(versionId: string) {
    if (!customerId) return;
    try { await apiRequest(`/customers/${customerId}/rebate-policies/versions/${versionId}`, token, { method: 'DELETE' }); await refresh(); }
    catch (error) { onError(error instanceof Error ? error.message : '返点政策删除失败'); }
  }

  async function disablePolicy(policyId: string) {
    if (!customerId) return;
    try { await apiRequest(`/customers/${customerId}/rebate-policies/${policyId}/disable`, token, { method: 'POST' }); await refresh(); }
    catch (error) { onError(error instanceof Error ? error.message : '返点政策停用失败'); }
  }

  const dimensionLabel = dimension === 'account' ? '账户维度' : dimension === 'subject' ? '主体维度' : '客户维度';

  return <Card title="客户返点政策（三维度）" extra={<Button type="primary" disabled={!customerId || (dimension === 'subject' && !subjectId) || (dimension === 'account' && (!subjectId || !accountId))} onClick={() => { form.setFieldsValue({ effectiveFrom: nowInputValue() }); setModalOpen(true); }}>新增{dimensionLabel}政策</Button>} loading={loading}>
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Select style={{ width: 240 }} placeholder="请选择客户" value={customerId} onChange={setCustomerId} options={customers.map((item) => ({ value: item.id, label: `${item.name}（${item.customerCode}）` }))} />
        <Select style={{ width: 140 }} value={dimension} onChange={(v) => { setDimension(v); setSubjectId(undefined); setAccountId(undefined); }} options={[{ value: 'customer', label: '客户维度' }, { value: 'subject', label: '主体维度' }, { value: 'account', label: '账户维度' }]} />
        {dimension !== 'customer' && <Select style={{ width: 220 }} placeholder="请选择广告主体" value={subjectId} onChange={(v) => { setSubjectId(v); setAccountId(undefined); }} allowClear options={subjects.map((s) => ({ value: s.id, label: s.name }))} />}
        {dimension === 'account' && <Select style={{ width: 220 }} placeholder="请选择广告账户" value={accountId} onChange={setAccountId} allowClear options={filteredAccounts.map((a) => ({ value: a.id, label: a.name }))} />}
        {dimension !== 'customer' && <Tooltip title="把该客户在「推广账户」里维护的账户同步为广告主体/广告账户"><Button icon={<SyncOutlined spin={syncing} />} loading={syncing} disabled={!customerId} onClick={() => void syncFromPromotion()}>从推广账户同步</Button></Tooltip>}
      </Space>

      {dimension !== 'customer' && subjects.length === 0 && <Alert type="warning" showIcon message="还没有可选的广告主体" description="点上方「从推广账户同步」，系统会按端口把该客户的推广账户归并成主体和账户。" />}
      {syncTip && <Alert type="success" showIcon message={syncTip} closable onClose={() => setSyncTip(undefined)} />}

      {!selectedCustomer && <Alert type="info" message="暂无可访问客户" />}

      {selectedCustomer && <Card size="small" title={`当前有效政策：${selectedCustomer.name}${selectedSubject ? ` / ${selectedSubject.name}` : ''}${selectedAccount ? ` / ${selectedAccount.name}` : ''}`}>
        <Space direction="vertical" style={{ width: '100%' }}>
          {(['FIXED_ADD', 'PRIVATE_DIVIDE'] as Policy['rebateType'][]).map((type) => {
            const item = currentPolicies[type];
            return <div key={type} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Tag color={type === 'FIXED_ADD' ? 'blue' : 'magenta'}>{formatType(type)}</Tag>
              {item
                ? <Typography.Text>{item.rate}% · {formatMode(item.calculationMode)} · {formatTime(item.effectiveFrom)} 至 {formatTime(item.effectiveTo)}</Typography.Text>
                : <Typography.Text type="secondary">未设置</Typography.Text>}
            </div>;
          })}
        </Space>
      </Card>}

      <Table rowKey="id" dataSource={history} pagination={false} columns={[
        { title: '维度', dataIndex: 'dimension', render: formatDimension, width: 100 },
        { title: '版本', dataIndex: 'version', width: 60 },
        { title: '返点类型', dataIndex: 'rebateType', render: formatType },
        { title: '计算方向', dataIndex: 'calculationMode', render: formatMode },
        { title: '返点比例', dataIndex: 'rate', render: (value: string) => `${value}%` },
        { title: '生效时间', dataIndex: 'effectiveFrom', render: formatTime },
        { title: '失效时间', dataIndex: 'effectiveTo', render: formatTime },
        { title: '状态', dataIndex: 'status', render: (value: string) => <Tag color={value === 'ACTIVE' ? 'green' : 'default'}>{value === 'ACTIVE' ? '有效' : '已停用'}</Tag> },
        {
          title: '操作', key: 'action', render: (_: unknown, row: Policy) => <Space size={0}>
            <Button type="link" onClick={() => openEdit(row)}>编辑</Button>
            {row.policyStatus === 'ACTIVE' && row.status === 'ACTIVE'
              ? <Button danger type="link" onClick={() => void disablePolicy(row.policyId)}>停用</Button>
              : <Popconfirm title="确认删除这条政策记录？" description="删除后不可恢复，已被采购单引用的记录会被拒绝。" okText="删除" cancelText="取消" onConfirm={() => void deletePolicy(row.id)}><Button danger type="link">删除</Button></Popconfirm>}
          </Space>,
        },
      ]} />
    </Space>

    <Modal title={`新增${dimensionLabel}返点政策`} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} okText="保存" cancelText="取消" width={620}>
      <Alert type="info" message={`客户：${selectedCustomer?.name || ''}${selectedSubject ? ` / 主体：${selectedSubject.name}` : ''}${selectedAccount ? ` / 账户：${selectedAccount.name}` : ''}`} style={{ marginBottom: 16 }} />
      <Form form={form} layout="vertical" onFinish={createPolicies} initialValues={{ modePublic: 'CASH_TO_CREDIT', modePrivate: 'CREDIT_TO_CASH' }}>
        <Card size="small" title="对公返点（常规）" style={{ marginBottom: 12 }}>
          <Space.Compact block>
            <Form.Item name="ratePublic" label="对公返点比例（%）" rules={[{ required: true, message: '请填写对公返点比例（没有就填 0）' }, { pattern: /^-?(?:0|[1-9]\d*)(?:\.\d{1,4})?$/, message: '请输入大于 -100 且小于 100 的比例' }]} style={{ flex: 1, marginRight: 12 }}>
              <Input placeholder="例如 10" />
            </Form.Item>
            <Form.Item name="modePublic" label="计算方向" rules={[{ required: true }]} style={{ width: 240 }}>
              <Select options={[{ value: 'CASH_TO_CREDIT', label: '人民币 → 账户币' }, { value: 'CREDIT_TO_CASH', label: '账户币 → 人民币' }]} />
            </Form.Item>
          </Space.Compact>
        </Card>
        <Card size="small" title="私返客户政策（激励/对私）" style={{ marginBottom: 12 }}>
          <Space.Compact block>
            <Form.Item name="ratePrivate" label="私返比例（%）" rules={[{ required: true, message: '请填写私返比例（没有就填 0）' }, { pattern: /^-?(?:0|[1-9]\d*)(?:\.\d{1,4})?$/, message: '请输入大于 -100 且小于 100 的比例' }]} style={{ flex: 1, marginRight: 12 }}>
              <Input placeholder="例如 5" />
            </Form.Item>
            <Form.Item name="modePrivate" label="计算方向" rules={[{ required: true }]} style={{ width: 240 }}>
              <Select options={[{ value: 'CREDIT_TO_CASH', label: '账户币 → 人民币' }, { value: 'CASH_TO_CREDIT', label: '人民币 → 账户币' }]} />
            </Form.Item>
          </Space.Compact>
        </Card>
        <Form.Item name="effectiveFrom" label="生效时间" rules={[{ required: true, message: '请选择生效时间' }]} {...dateFieldProps}>{datePickerNode('选择生效时间')}</Form.Item>
        <Form.Item name="effectiveTo" label="失效时间（留空表示长期有效）" {...dateFieldProps}>{datePickerNode('选择失效时间')}</Form.Item>
        <Form.Item name="remark" label="备注"><Input.TextArea maxLength={255} showCount /></Form.Item>
      </Form>
    </Modal>

    <Modal title={`编辑返点政策（${editing ? formatType(editing.rebateType) : ''} / 第 ${editing?.version ?? ''} 版）`} open={!!editing} onCancel={() => setEditing(null)} onOk={() => editForm.submit()} okText="保存修改" cancelText="取消" width={560}>
      <Form form={editForm} layout="vertical" onFinish={updatePolicy}>
        <Form.Item name="rate" label="返点比例（%）" rules={[{ required: true, message: '请输入返点比例' }, { pattern: /^-?(?:0|[1-9]\d*)(?:\.\d{1,4})?$/, message: '请输入大于 -100 且小于 100 的比例' }]}><Input /></Form.Item>
        <Form.Item name="calculationMode" label="计算方向" rules={[{ required: true }]}><Select options={[{ value: 'CASH_TO_CREDIT', label: '人民币 → 账户币' }, { value: 'CREDIT_TO_CASH', label: '账户币 → 人民币' }]} /></Form.Item>
        <Form.Item name="effectiveFrom" label="生效时间" rules={[{ required: true, message: '请选择生效时间' }]} {...dateFieldProps}>{datePickerNode('选择生效时间')}</Form.Item>
        <Form.Item name="effectiveTo" label="失效时间（留空表示长期有效）" {...dateFieldProps}>{datePickerNode('选择失效时间')}</Form.Item>
        <Form.Item name="remark" label="备注"><Input.TextArea maxLength={255} showCount /></Form.Item>
      </Form>
    </Modal>
  </Card>;
}
