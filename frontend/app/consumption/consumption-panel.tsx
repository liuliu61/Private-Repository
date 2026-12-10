'use client';

import { useEffect, useMemo, useState } from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { apiRequest } from '../utils/api';
import { Button, Card, Col, DatePicker, Row, Select, Space, Statistic, Table, Tag } from 'antd';

type Customer = { id: string; name: string; customerCode: string };
type ConsumptionRecord = {
  id: string; recordNo: string; customerId: string; customer?: { name: string; customerCode: string };
  adAccount?: { id: string; accountName: string };
  consumptionDate: string; creditAmount: string; cashAmount: string; rebateAmount: string;
  serviceCost: string; profitAmount: string; remark?: string;
};
type Overview = {
  totalCredit: string; totalCash: string; totalRebate: string; totalServiceCost: string;
  totalProfit: string; recordCount: number;
  availableCount?: number; pendingCount?: number; latestConsumptionDate?: string | null;
  topCustomers: Array<{ customerId: string; customerName: string; creditAmount: string; profit: string }>;
  dailyTrend: Array<{ date: string; creditAmount: string; profit: string }>;
};

function formatMoney(value: string | number) {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  return (Number.isFinite(num) ? num : 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ConsumptionPanel({ token, customers: propCustomers, onError }: { token: string; customers: Customer[]; onError: (message: string) => void }) {
  const [records, setRecords] = useState<ConsumptionRecord[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(false);
  const [localCustomers, setLocalCustomers] = useState<Customer[]>(propCustomers);
  const [filterCustomer, setFilterCustomer] = useState<string>();
  const defaultRange = (): [string, string] => [dayjs().subtract(6, 'day').format('YYYY-MM-DD'), dayjs().format('YYYY-MM-DD')];
  const [filterDate, setFilterDate] = useState<[string, string] | undefined>(defaultRange);

  useEffect(() => {
    async function loadCustomers() {
      try {
        const res = await apiRequest<{ items: Customer[] } | Customer[]>('/customers?page=1&pageSize=100', token);
        setLocalCustomers(Array.isArray(res) ? res : (res.items || []));
      } catch { /* 忽略 */ }
    }
    void loadCustomers();
  }, [token]);

  const customers = localCustomers.length > 0 ? localCustomers : propCustomers;

  async function refresh() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: '1', pageSize: '100' });
      if (filterCustomer) params.set('customerId', filterCustomer);
      if (filterDate?.[0]) params.set('startDate', filterDate[0]);
      if (filterDate?.[1]) params.set('endDate', filterDate[1]);
      const [listData, ov] = await Promise.all([
        apiRequest<{ items: ConsumptionRecord[] }>(`/consumption/records?${params.toString()}`, token),
        apiRequest<Overview>(`/consumption/overview?${params.toString()}`, token),
      ]);
      setRecords(listData.items);
      setOverview(ov);
    } catch (error) { onError(error instanceof Error ? error.message : '消耗分析查询失败'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [token, filterCustomer, filterDate]);

  const profitRate = useMemo(() => {
    if (!overview || parseFloat(overview.totalCredit) === 0) return '0.00';
    return ((parseFloat(overview.totalProfit) / parseFloat(overview.totalCredit)) * 100).toFixed(2);
  }, [overview]);

  const emptyText = (() => {
    if (loading) return '加载中…';
    if (overview?.pendingCount) return `该客户有 ${overview.pendingCount} 笔待确认充值单，确认到账后会自动计入`;
    if (overview?.availableCount) {
      const latest = overview.latestConsumptionDate ? dayjs(overview.latestConsumptionDate).format('YYYY年MM月DD日') : '-';
      return `当前时间范围内没有到账流水；该客户共 ${overview.availableCount} 笔，最近一笔在 ${latest}，可点「全部时间」查看`;
    }
    return '该客户暂无账户币到账流水；客户充值确认到账后，这里会自动出现数据';
  })();

  return (
    <Card title="消耗分析 / 经分" extra={<Tag color="blue">数据自动取自客户账户币到账流水</Tag>} loading={loading}>
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Space wrap>
          <Select style={{ width: 240 }} placeholder="按客户筛选" value={filterCustomer} onChange={setFilterCustomer} allowClear options={customers.map((c) => ({ value: c.id, label: `${c.name}（${c.customerCode}）` }))} />
          <DatePicker.RangePicker
            format="YYYY年MM月DD日"
            value={filterDate ? [dayjs(filterDate[0]) as Dayjs, dayjs(filterDate[1]) as Dayjs] : null}
            allowClear
            placeholder={['开始日期', '结束日期']}
            onChange={(_, dateStrings) => {
              if (dateStrings[0] && dateStrings[1]) setFilterDate([dateStrings[0], dateStrings[1]]);
              else setFilterDate(undefined);
            }}
          />
          {filterDate && <Button size="small" onClick={() => setFilterDate(undefined)}>全部时间</Button>}
        </Space>

        {overview && (
          <Row gutter={[16, 16]}>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="总消耗(币)" value={formatMoney(overview.totalCredit)} /></Card></Col>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="总现金消耗" value={formatMoney(overview.totalCash)} prefix="¥" /></Card></Col>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="总返点" value={formatMoney(overview.totalRebate)} /></Card></Col>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="总服务成本" value={formatMoney(overview.totalServiceCost)} prefix="¥" /></Card></Col>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="总毛利" value={formatMoney(overview.totalProfit)} prefix="¥" valueStyle={{ color: parseFloat(overview.totalProfit) >= 0 ? '#5fd48a' : '#ff8a95' }} /></Card></Col>
            <Col xs={12} sm={8} lg={4}><Card><Statistic title="毛利率" value={profitRate} suffix="%" /></Card></Col>
          </Row>
        )}

        {overview?.topCustomers && overview.topCustomers.length > 0 && (
          <Card size="small" title="客户消耗TOP10">
            <Table rowKey="customerId" dataSource={overview.topCustomers} pagination={false} size="small" columns={[
              { title: '排名', key: 'rank', render: (_: unknown, __: unknown, index: number) => index + 1, width: 60 },
              { title: '客户', dataIndex: 'customerName' },
              { title: '消耗(币)', dataIndex: 'creditAmount', render: (v: string) => formatMoney(v) },
              { title: '毛利', dataIndex: 'profit', render: (v: string) => <span style={{ color: parseFloat(v) >= 0 ? '#5fd48a' : '#ff8a95' }}>¥{formatMoney(v)}</span> },
            ]} />
          </Card>
        )}

        <Card size="small" title="消耗明细">
          <Table rowKey="id" dataSource={records} pagination={{ pageSize: 20 }} size="small" locale={{ emptyText: emptyText }} columns={[
            { title: '业务单号', dataIndex: 'recordNo', width: 170 },
            { title: '客户', dataIndex: ['customer', 'name'], width: 150 },
            { title: '推广账户', dataIndex: ['adAccount', 'accountName'], width: 150, render: (v: string) => v || '-' },
            { title: '消耗日期', dataIndex: 'consumptionDate', render: (v: string) => new Date(v).toLocaleDateString('zh-CN'), width: 110 },
            { title: '消耗(币)', dataIndex: 'creditAmount', render: (v: string) => formatMoney(v), width: 110 },
            { title: '现金消耗', dataIndex: 'cashAmount', render: (v: string) => `¥${formatMoney(v)}`, width: 110 },
            { title: '返点', dataIndex: 'rebateAmount', render: (v: string) => formatMoney(v), width: 100 },
            { title: '服务成本', dataIndex: 'serviceCost', render: (v: string) => `¥${formatMoney(v)}`, width: 110 },
            { title: '毛利', dataIndex: 'profitAmount', render: (v: string) => <span style={{ color: parseFloat(v) >= 0 ? '#5fd48a' : '#ff8a95' }}>¥{formatMoney(v)}</span>, width: 110 },
            { title: '备注', dataIndex: 'remark', ellipsis: true, render: (v: string) => v || '-' },
          ]} />
        </Card>
      </Space>
    </Card>
  );
}
