'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../utils/api';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select, Popconfirm,
  message, Descriptions, Row, Col, Divider, Avatar, Typography
} from 'antd';
import { ReloadOutlined, PlusOutlined, SaveOutlined, UserOutlined, DeleteOutlined, TeamOutlined, EditOutlined } from '@ant-design/icons';

interface SettingsPanelProps {
  token: string;
  onError: (error: string) => void;
}

export default function SettingsPanel({ token, onError }: SettingsPanelProps) {
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'org' | 'password' | 'about' | 'recharge'>('org');
  const [rcLoading, setRcLoading] = useState(false);
  const [rechargeCards, setRechargeCards] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<any>(null);
  const [cardSaving, setCardSaving] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assigningCard, setAssigningCard] = useState<any>(null);
  const [assignIncludeIds, setAssignIncludeIds] = useState<string[]>([]);
  const [assignExcludeIds, setAssignExcludeIds] = useState<string[]>([]);
  const [assignSaving, setAssignSaving] = useState(false);
  const [cardForm] = Form.useForm();
  const [pwdForm] = Form.useForm();
  const [pwdLoading, setPwdLoading] = useState(false);
  const [orgForm] = Form.useForm();
  const [showOrgModal, setShowOrgModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState<any>(null);
  const [orgSaving, setOrgSaving] = useState(false);

  const fetchOrganizations = useCallback(async () => {
    try {
      const data = await apiRequest('/organizations?page=1&pageSize=50', token, {});
      setOrganizations(Array.isArray(data) ? data : data.items || []);
    } catch (e: any) { onError(e.message); }
  }, [token, onError]);

  useEffect(() => { fetchOrganizations(); }, [fetchOrganizations]);

  const openOrgModal = (org?: any) => {
    setEditingOrg(org || null);
    orgForm.setFieldsValue(
      org
        ? { code: org.code, name: org.name, type: org.type, parentId: org.parentId || undefined }
        : { code: '', name: '', type: 'PRIMARY_AGENT', parentId: undefined }
    );
    setShowOrgModal(true);
  };

  const handleSaveOrg = async (values: any) => {
    setOrgSaving(true);
    try {
      const payload = { ...values, parentId: values.parentId || null };
      if (editingOrg) {
        await apiRequest(`/organizations/${editingOrg.id}`, token, {
          method: 'PUT',
          body: JSON.stringify({ name: payload.name, type: payload.type, parentId: payload.parentId }),
        });
        message.success('组织已更新');
      } else {
        await apiRequest('/organizations', token, {
          method: 'POST',
          body: JSON.stringify({ code: payload.code, name: payload.name, type: payload.type, parentId: payload.parentId || undefined }),
        });
        message.success('组织已创建');
      }
      setShowOrgModal(false);
      fetchOrganizations();
    } catch (e: any) {
      onError(e.message);
    } finally {
      setOrgSaving(false);
    }
  };

  const fetchRechargeAccounts = useCallback(async () => {
    setRcLoading(true);
    try {
      const data = await apiRequest('/portal/admin/recharge-accounts', token, {});
      setRechargeCards(Array.isArray(data) ? data : []);
    } catch (e: any) { onError(e.message); } finally { setRcLoading(false); }
  }, [token, onError]);

  const fetchCustomers = useCallback(async () => {
    try {
      const data = await apiRequest('/customers', token, {});
      setCustomers(Array.isArray(data) ? data : data.items || []);
    } catch { /* 客户列表失败不阻塞银行卡配置 */ }
  }, [token]);

  useEffect(() => {
    if (activeTab !== 'recharge') return;
    fetchRechargeAccounts();
    fetchCustomers();
  }, [activeTab, fetchRechargeAccounts, fetchCustomers]);

  const openCardModal = (card?: any) => {
    setEditingCard(card || null);
    cardForm.setFieldsValue(card ? {
      configType: card.configType,
      cardLabel: card.cardLabel || '',
      accountName: card.accountName || '',
      bankName: card.bankName || '',
      accountNo: card.accountNo || '',
      remark: card.remark || '',
      status: card.status || 'ENABLED',
      sortOrder: card.sortOrder ?? 0,
    } : {
      configType: 'PUBLIC', cardLabel: '', accountName: '', bankName: '', accountNo: '', remark: '', status: 'ENABLED', sortOrder: 0,
    });
    setCardModalOpen(true);
  };

  const handleSaveCard = async () => {
    const values = await cardForm.validateFields();
    setCardSaving(true);
    try {
      if (editingCard) {
        await apiRequest(`/portal/admin/recharge-accounts/${editingCard.id}`, token, { method: 'PUT', body: JSON.stringify(values) });
        message.success('银行卡已更新');
      } else {
        await apiRequest('/portal/admin/recharge-accounts', token, { method: 'POST', body: JSON.stringify(values) });
        message.success('银行卡已添加');
      }
      setCardModalOpen(false);
      fetchRechargeAccounts();
    } catch (e: any) { onError(e.message); } finally { setCardSaving(false); }
  };

  const handleDeleteCard = async (card: any) => {
    try {
      await apiRequest(`/portal/admin/recharge-accounts/${card.id}`, token, { method: 'DELETE' });
      message.success('已删除');
      fetchRechargeAccounts();
    } catch (e: any) { onError(e.message); }
  };

  const openAssign = (card: any) => {
    setAssigningCard(card);
    setAssignIncludeIds((card.customers || []).map((c: any) => c.id));
    setAssignExcludeIds((card.excludedCustomers || []).map((c: any) => c.id));
    setAssignOpen(true);
  };

  const handleAssign = async () => {
    if (!assigningCard) return;
    setAssignSaving(true);
    try {
      await apiRequest(`/portal/admin/recharge-accounts/${assigningCard.id}/customers`, token, {
        method: 'PUT',
        body: JSON.stringify({
          includeCustomerIds: assignIncludeIds,
          excludeCustomerIds: assignIncludeIds.length ? [] : assignExcludeIds,
          expectedUpdatedAt: assigningCard.updatedAt,
        }),
      });
      message.success(
        assignIncludeIds.length
          ? `已设置为仅 ${assignIncludeIds.length} 个客户可见`
          : assignExcludeIds.length
            ? `公共卡，已排除 ${assignExcludeIds.length} 个客户`
            : '已设为公共卡（全部客户可见）',
      );
      setAssignOpen(false);
      fetchRechargeAccounts();
    } catch (e: any) { onError(e.message); } finally { setAssignSaving(false); }
  };

  const cardColumns = [
    { title: '卡名称', dataIndex: 'cardLabel', key: 'cardLabel', width: 150, render: (v: string) => v || '-' },
    { title: '类型', dataIndex: 'configType', key: 'configType', width: 80,
      render: (v: string) => <Tag color={v === 'PUBLIC' ? 'blue' : 'green'}>{v === 'PUBLIC' ? '对公' : '对私'}</Tag> },
    { title: '户名', dataIndex: 'accountName', key: 'accountName', width: 160, render: (v: string) => v || '-' },
    { title: '开户行', dataIndex: 'bankName', key: 'bankName', width: 180, render: (v: string) => v || '-' },
    { title: '账号', dataIndex: 'accountNo', key: 'accountNo', width: 220,
      render: (v: string, r: any) => (v
        ? <Space size={4}>
            <span style={{ fontFamily: 'monospace' }}>{r.accountNoMasked || v}</span>
            <Typography.Text copyable={{ text: v, tooltips: ['复制完整卡号', '已复制'] }} style={{ fontSize: 12 }} />
          </Space>
        : '-') },
    { title: '分配客户', key: 'customers', width: 220,
      render: (_: any, r: any) => (r.customers?.length
        ? <Space size={4} wrap>{r.customers.slice(0, 2).map((c: any) => <Tag key={c.id} color="blue">{c.name}</Tag>)}{r.customers.length > 2 && <Tag>+{r.customers.length - 2}</Tag>}</Space>
        : r.excludedCustomers?.length
          ? <Space size={4} wrap><Tag color="purple">公共卡</Tag><Tag>排除 {r.excludedCustomers.length} 人</Tag></Space>
          : <Tag color="purple">公共卡（全部客户）</Tag>) },
    { title: '状态', dataIndex: 'status', key: 'status', width: 80,
      render: (v: string) => <Tag color={v === 'DISABLED' ? 'default' : 'green'}>{v === 'DISABLED' ? '停用' : '启用'}</Tag> },
    { title: '操作', key: 'action', width: 200,
      render: (_: any, r: any) => (
        <Space size={0}>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openCardModal(r)}>编辑</Button>
          <Button type="link" size="small" icon={<TeamOutlined />} onClick={() => openAssign(r)}>分配</Button>
          <Popconfirm title="删除这张银行卡？" description="分配关系会一并删除，已提交的充值单不受影响。" onConfirm={() => handleDeleteCard(r)} okText="删除" cancelText="取消">
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ) },
  ];

  const handleChangePassword = async (values: any) => {
    if (values.newPassword !== values.confirmPassword) {
      message.error('两次输入的新密码不一致');
      return;
    }
    setPwdLoading(true);
    try {
      await apiRequest('/auth/change-password', token, {
        method: 'POST',
        body: JSON.stringify({ oldPassword: values.oldPassword, newPassword: values.newPassword }),
      });
      message.success('密码修改成功，请重新登录');
      pwdForm.resetFields();
      setTimeout(() => {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }, 1500);
    } catch (e: any) {
      onError(e.message);
    } finally {
      setPwdLoading(false);
    }
  };

  const orgColumns = [
    { title: '组织名称', dataIndex: 'name', key: 'name', width: 200 },
    { title: '组织编码', dataIndex: 'code', key: 'code', width: 150 },
    { title: '组织类型', dataIndex: 'type', key: 'type', width: 150, render: (v: string) => {
      const map: Record<string, string> = { PLATFORM: '平台', PRIMARY_AGENT: '一级代理', SECONDARY_AGENT: '二级代理', CUSTOMER: '客户' };
      return <Tag color="blue">{map[v] || v}</Tag>;
    }},
    { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: (v: string) => <Tag color={v === 'ACTIVE' ? 'green' : 'default'}>{v === 'ACTIVE' ? '正常' : '停用'}</Tag> },
    { title: '创建时间', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => v ? new Date(v).toLocaleString('zh-CN') : '-' },
    {
      title: '操作', key: 'action', width: 90,
      render: (_: any, record: any) => (
        <Button type="link" size="small" onClick={() => openOrgModal(record)}>编辑</Button>
      ),
    },
  ];

  return (
    <div>
      <Card
        title="系统设置"
        tabList={[
          { key: 'org', tab: '组织管理' },
          { key: 'password', tab: '修改密码' },
          { key: 'recharge', tab: '收款账户' },
          { key: 'about', tab: '关于系统' },
        ]}
        activeTabKey={activeTab}
        onTabChange={(key) => setActiveTab(key as 'org' | 'password' | 'about' | 'recharge')}
        extra={<Button icon={<ReloadOutlined />} onClick={fetchOrganizations}>刷新</Button>}
      >
        {activeTab === 'org' && (
          <div>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              管理系统中的组织（代理商）信息。当前系统采用组织级数据隔离，每个组织的数据相互独立。
            </Typography.Paragraph>
            <div style={{ marginBottom: 12 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openOrgModal()}>新增组织</Button>
            </div>
            <Table rowKey="id" dataSource={organizations} columns={orgColumns} loading={loading}
              pagination={{ pageSize: 10, showTotal: (t: number) => `共 ${t} 个组织` }} scroll={{ x: 800 }} />
          </div>
        )}

        {activeTab === 'password' && (
          <div style={{ maxWidth: 480 }}>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              修改当前登录账号的密码。密码修改成功后需要重新登录。
            </Typography.Paragraph>
            <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword}>
              <Form.Item name="oldPassword" label="旧密码" rules={[{ required: true, message: '请输入旧密码' }]}>
                <Input.Password placeholder="请输入当前密码" />
              </Form.Item>
              <Form.Item name="newPassword" label="新密码" rules={[{ required: true, message: '请输入新密码' }, { min: 6, message: '密码至少 6 位' }]}>
                <Input.Password placeholder="请输入新密码（至少 6 位）" />
              </Form.Item>
              <Form.Item name="confirmPassword" label="确认新密码" rules={[{ required: true, message: '请再次输入新密码' }]}>
                <Input.Password placeholder="请再次输入新密码" />
              </Form.Item>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={pwdLoading}>确认修改</Button>
              </Form.Item>
            </Form>
          </div>
        )}

        {activeTab === 'recharge' && (
          <div>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
              维护收款银行卡并按组织隔离分配给客户。C 端客户点「钱包充值」时，只显示本组织内分配给自己的卡；未分配的卡作为公共卡对所有客户显示，也可以单独排除某些客户。充值单会记录打款卡信息，历史可追溯。
            </Typography.Paragraph>
            <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openCardModal()}>新增银行卡</Button>
              <Button icon={<ReloadOutlined />} onClick={fetchRechargeAccounts} loading={rcLoading}>刷新</Button>
            </div>
            <Table
              rowKey="id"
              dataSource={rechargeCards}
              columns={cardColumns as any}
              loading={rcLoading}
              pagination={false}
              scroll={{ x: 1200 }}
              locale={{ emptyText: '还没有配置银行卡，点「新增银行卡」添加' }}
            />

            <Modal
              title={editingCard ? '编辑银行卡' : '新增银行卡'}
              open={cardModalOpen}
              onCancel={() => setCardModalOpen(false)}
              onOk={handleSaveCard}
              confirmLoading={cardSaving}
              okText="保存"
              cancelText="取消"
              destroyOnClose
            >
              <Form form={cardForm} layout="vertical" preserve={false}>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="configType" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
                      <Select options={[{ value: 'PUBLIC', label: '对公' }, { value: 'PRIVATE', label: '对私' }]} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="cardLabel" label="卡名称" tooltip="方便内部区分，如「招商银行-对公主卡」">
                      <Input placeholder="如：招商银行-对公主卡" maxLength={60} />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item name="accountName" label="户名" rules={[{ required: true, message: '请填写开户户名' }]}>
                  <Input placeholder="开户名称" maxLength={100} />
                </Form.Item>
                <Form.Item name="bankName" label="开户行">
                  <Input placeholder="如：招商银行大连分行营业部" maxLength={100} />
                </Form.Item>
                <Form.Item
                  name="accountNo"
                  label="账号"
                  rules={[
                    { required: true, message: '请填写银行账号' },
                    { pattern: /^[\d\s-]{6,40}$/, message: '账号应为 6～40 位数字' },
                  ]}
                  normalize={(v: string) => (v || '').replace(/[\s-]/g, '')}
                >
                  <Input placeholder="银行卡号，可粘贴带空格的卡号" maxLength={50} />
                </Form.Item>
                <Form.Item name="remark" label="备注">
                  <Input placeholder="选填，会显示给客户" maxLength={200} />
                </Form.Item>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="status" label="状态">
                      <Select options={[{ value: 'ENABLED', label: '启用' }, { value: 'DISABLED', label: '停用' }]} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="sortOrder" label="排序" tooltip="数字越小越靠前">
                      <Input type="number" placeholder="0" />
                    </Form.Item>
                  </Col>
                </Row>
              </Form>
            </Modal>

            <Modal
              title={`分配客户${assigningCard?.cardLabel ? ` · ${assigningCard.cardLabel}` : ''}`}
              open={assignOpen}
              onCancel={() => setAssignOpen(false)}
              onOk={handleAssign}
              confirmLoading={assignSaving}
              okText="保存分配"
              cancelText="取消"
              destroyOnClose
            >
              <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
                两种用法选一种：填「指定可见」= 只有这些人能看到；留空则为公共卡，可在「排除」里去掉不想给的人。
              </Typography.Paragraph>
              <div style={{ marginBottom: 6 }}>指定可见客户（非空时忽略排除名单）</div>
              <Select
                mode="multiple"
                allowClear
                style={{ width: '100%', marginBottom: 16 }}
                placeholder="不选=公共卡"
                value={assignIncludeIds}
                onChange={(v) => setAssignIncludeIds(v)}
                optionFilterProp="label"
                showSearch
                maxTagCount="responsive"
                options={customers.map((c: any) => ({ value: c.id, label: `${c.name}${c.customerCode ? `（${c.customerCode}）` : ''}` }))}
              />
              <div style={{ marginBottom: 6 }}>排除客户（仅公共卡生效）</div>
              <Select
                mode="multiple"
                allowClear
                disabled={assignIncludeIds.length > 0}
                style={{ width: '100%' }}
                placeholder={assignIncludeIds.length ? '已设置指定可见，排除名单不生效' : '这些客户看不到这张卡'}
                value={assignExcludeIds}
                onChange={(v) => setAssignExcludeIds(v)}
                optionFilterProp="label"
                showSearch
                maxTagCount="responsive"
                options={customers
                  .filter((c: any) => !assignIncludeIds.includes(c.id))
                  .map((c: any) => ({ value: c.id, label: `${c.name}${c.customerCode ? `（${c.customerCode}）` : ''}` }))}
              />
            </Modal>
          </div>
        )}

        {activeTab === 'about' && (
          <div>
            <Row gutter={[24, 24]}>
              <Col span={12}>
                <Card title="系统信息">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="系统名称">代理商财务记账与返点结算系统</Descriptions.Item>
                    <Descriptions.Item label="系统版本">v1.0.0</Descriptions.Item>
                    <Descriptions.Item label="技术栈">NestJS 11 + Prisma 6 + PostgreSQL + Next.js 15 + Ant Design 5</Descriptions.Item>
                    <Descriptions.Item label="部署环境">宝塔 Linux + PM2 + Nginx</Descriptions.Item>
                  </Descriptions>
                </Card>
              </Col>
              <Col span={12}>
                <Card title="功能模块">
                  <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                    <div><Tag color="green">已完成</Tag> 工作台 / 账户管理 / 资金流水</div>
                    <div><Tag color="green">已完成</Tag> 收款管理（银行流水/收款记录/对公对私入账）</div>
                    <div><Tag color="green">已完成</Tag> 充值付款（补款申请/OA审批/付款/完成）</div>
                    <div><Tag color="green">已完成</Tag> 发票管理（任务/审核/完成开票/客户开票信息）</div>
                    <div><Tag color="green">已完成</Tag> 客户钱包（授信/垫款/调整/期初余额）</div>
                    <div><Tag color="green">已完成</Tag> 外采管理（订单/钱包配置/供应商政策）</div>
                    <div><Tag color="green">已完成</Tag> 结算管理（客户结算/一级代理结算）</div>
                    <div><Tag color="green">已完成</Tag> 财务调整 / 服务费对账 / 返点管理</div>
                    <div><Tag color="blue">进行中</Tag> 系统设置 / 权限管理 / Excel导入导出</div>
                  </Space>
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </Card>

      <Modal
        title={editingOrg ? '编辑组织' : '新增组织'}
        open={showOrgModal}
        onCancel={() => setShowOrgModal(false)}
        onOk={() => orgForm.submit()}
        confirmLoading={orgSaving}
        okText="保存"
        cancelText="取消"
        destroyOnClose
      >
        <Form form={orgForm} layout="vertical" onFinish={handleSaveOrg}>
          <Form.Item name="code" label="组织编码" rules={[{ required: true, message: '请输入组织编码' }]}>
            <Input placeholder="如 ORG-DL-01，创建后不可修改" disabled={!!editingOrg} maxLength={50} />
          </Form.Item>
          <Form.Item name="name" label="组织名称" rules={[{ required: true, message: '请输入组织名称' }]}>
            <Input placeholder="如 大连一级代理" maxLength={100} />
          </Form.Item>
          <Form.Item name="type" label="组织类型" rules={[{ required: true, message: '请选择组织类型' }]}>
            <Select options={[
              { value: 'PLATFORM', label: '平台' },
              { value: 'PRIMARY_AGENT', label: '一级代理' },
              { value: 'SECONDARY_AGENT', label: '二级代理' },
            ]} />
          </Form.Item>
          <Form.Item name="parentId" label="上级组织">
            <Select
              allowClear
              placeholder="不选则为顶级组织"
              options={organizations.filter((o) => o.id !== editingOrg?.id).map((o) => ({ value: o.id, label: o.name }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
