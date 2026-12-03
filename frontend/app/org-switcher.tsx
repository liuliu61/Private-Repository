'use client';

import { useEffect, useState } from 'react';
import { Select, Tooltip } from 'antd';
import { ApartmentOutlined } from '@ant-design/icons';
import { apiRequest, getOrgId, getToken, setOrgId } from './utils/api';

interface OrgOption {
  id: string;
  name: string;
  code?: string;
}

/**
 * 组织切换器：仅在当前用户可访问多个组织时出现。
 * 切换后写入 localStorage 并整页刷新，保证所有面板按新组织重新取数。
 */
export default function OrgSwitcher() {
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<OrgOption[]>('/organizations', token)
      .then((rows) => {
        if (cancelled) return;
        const list = (rows || []).map((row) => ({ id: row.id, name: row.name, code: row.code }));
        setOrgs(list);
        const stored = getOrgId();
        const valid = stored && list.some((o) => o.id === stored) ? stored : list[0]?.id;
        if (valid && valid !== stored) setOrgId(valid);
        setCurrent(valid);
      })
      .catch(() => {
        if (!cancelled) setOrgs([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading || orgs.length < 2) return null;

  return (
    <Tooltip title="当前组织">
      <Select
        className="org-switcher"
        size="small"
        value={current}
        loading={loading}
        suffixIcon={<ApartmentOutlined />}
        style={{ width: 210 }}
        options={orgs.map((org) => ({
          value: org.id,
          label: org.code ? `${org.name}（${org.code}）` : org.name,
        }))}
        onChange={(value) => {
          setOrgId(value);
          window.location.reload();
        }}
        popupMatchSelectWidth={false}
      />
    </Tooltip>
  );
}
