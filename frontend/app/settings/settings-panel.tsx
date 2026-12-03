'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../utils/api';
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, Select,
  message, Descriptions, Row, Col, Divider, Avatar, Typography
} from 'antd';
import { ReloadOutlined, PlusOutlined, SaveOutlined, UserOutlined } from '@ant-design/icons';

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
  const [rcSaving, setRcSaving] = useState(false);
  const [rechargePub, setRechargePub] = useState<any>({ accountName: '', bankName: '', accountNo: '', remark: '' });
  const [rechargePrv, setRechargePrv] = useState<any>({ accountName: '', bankName: '', accountNo: '', remark: '' });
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
    try {
      const data = await apiRequest('/portal/admin/recharge-accounts', token, {});
      setRechargePub(data?.public || { accountName: '', bankName: '', accountNo: '', remark: '' });
      setRechargePrv(data?.private || { accountName: '', bankName: '', accountNo: '', remark: '' });
    } catch (e: any) { onError(e.message); }
  }, [token, onError]);

  useEffect(() => { if (activeTab === 'recharge') fetchRechargeAccounts(); }, [activeTab, fetchRechargeAccounts]);

  const handleSaveRecharge = async () => {
    setRcSaving(true);
    try {
      await apiRequest('/portal/admin/recharge-accounts', token, {
        method: 'PUT',
        body: JSON.stringify({ public: rechargePub, private: rechargePrv }),
      });
      message.success('收款账户配置已保存');
    } catch (e: any) { onError(e.message); } finally { setRcSaving(false); }
  };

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
            <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
              配置客户钱包充值时展示的对公 / 对私收款账户，保存后 C 端（客户中心）钱包充值弹窗将展示给客户。
            </Typography.Paragraph>
            <Row gutter={[24, 24]}>
              <Col xs={24} lg={12}>
                <Card title="对公账户" size="small" extra={<Tag color="blue">对公</Tag>}>
                  <Space direction="vertical" size="small" style={{ width: '100%' }}>
                    <Input placeholder="户名" value={rechargePub.accountName} onChange={(e) => setRechargePub({ ...rechargePub, accountName: e.target.value })} />
                    <Input placeholder="开户行" value={rechargePub.bankName} onChange={(e) => setRechargePub({ ...rechargePub, bankName: e.target.value })} />
                    <Input placeholder="账号" value={rechargePub.accountNo} onChange={(e) => setRechargePub({ ...rechargePub, accountNo: e.target.value })} />
                    <Input placeholder="备注（选填）" value={rechargePub.remark} onChange={(e) => setRechargePub({ ...rechargePub, remark: e.target.value })} />
                  </Space>
                </Card>
              </Col>
              <Col xs={24} lg={12}>
                <Card title="对私账户" size="small" extra={<Tag color="green">对私</Tag>}>
                  <Space direction="vertical" size="small" style={{ width: '100%' }}>
                    <Input placeholder="户名" value={rechargePrv.accountName} onChange={(e) => setRechargePrv({ ...rechargePrv, accountName: e.target.value })} />
                    <Input placeholder="开户行" value={rechargePrv.bankName} onChange={(e) => setRechargePrv({ ...rechargePrv, bankName: e.target.value })} />
                    <Input placeholder="账号" value={rechargePrv.accountNo} onChange={(e) => setRechargePrv({ ...rechargePrv, accountNo: e.target.value })} />
                    <Input placeholder="备注（选填）" value={rechargePrv.remark} onChange={(e) => setRechargePrv({ ...rechargePrv, remark: e.target.value })} />
                  </Space>
                </Card>
              </Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              <Button type="primary" icon={<SaveOutlined />} loading={rcSaving} onClick={handleSaveRecharge}>保存收款账户</Button>
            </div>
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
