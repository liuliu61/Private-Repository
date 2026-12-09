'use client';
import { useState, useEffect } from 'react';
import { apiRequest, getToken } from '../utils/api';

export default function SystemManagementPage() {
  const [activeTab, setActiveTab] = useState('departments');
  const [departments, setDepartments] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showPermModal, setShowPermModal] = useState(false);
  const [editingDept, setEditingDept] = useState<any>(null);
  const [newDeptParent, setNewDeptParent] = useState<string>('');
  const [editingRole, setEditingRole] = useState<any>(null);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [selectedRolePerms, setSelectedRolePerms] = useState<string[]>([]);

  const tabs = [
    { key: 'departments', label: '部门管理' },
    { key: 'roles', label: '角色管理' },
    { key: 'users', label: '用户管理' },
  ];

  useEffect(() => {
    // 部门和角色是用户表单的下拉/勾选项，挂载时先加载，避免"用户管理"里角色区空白
    loadDepartments();
    loadRoles();
    loadUsers();
  }, []);

  useEffect(() => {
    if (activeTab === 'departments') loadDepartments();
    if (activeTab === 'roles') loadRoles();
    if (activeTab === 'users') { loadUsers(); loadRoles(); }
  }, [activeTab]);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/departments?tree=true', getToken());
      setDepartments(res || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const loadRoles = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/roles', getToken());
      setRoles(res.items || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/users?page=1&pageSize=100', getToken());
      setUsers(res.items || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const loadPermissions = async () => {
    try {
      const res = await apiRequest('/roles/permissions', getToken());
      setPermissions(res || {});
    } catch (e) { console.error(e); }
  };

  const saveDepartment = async (data: any) => {
    try {
      if (editingDept) {
        await apiRequest(`/departments/${editingDept.id}`, getToken(), { method: 'PUT', body: JSON.stringify(data) });
      } else {
        await apiRequest('/departments', getToken(), { method: 'POST', body: JSON.stringify(data) });
      }
      setShowDeptModal(false);
      loadDepartments();
    } catch (e: any) { alert(e.message || '保存失败'); }
  };

  const saveRole = async (data: any) => {
    try {
      if (editingRole) {
        await apiRequest(`/roles/${editingRole.id}`, getToken(), { method: 'PUT', body: JSON.stringify(data) });
      } else {
        await apiRequest('/roles', getToken(), { method: 'POST', body: JSON.stringify(data) });
      }
      setShowRoleModal(false);
      loadRoles();
    } catch (e: any) { alert(e.message || '保存失败'); }
  };

  const saveUser = async (data: any) => {
    try {
      const payload = { ...data };
      // 可选字段留空时不要提交空串，否则后端会按格式校验直接 400
      if (typeof payload.email === 'string' && payload.email.trim() === '') delete payload.email;
      if (typeof payload.phone === 'string' && payload.phone.trim() === '') delete payload.phone;
      if (!payload.departmentId) delete payload.departmentId;
      delete payload.userRoles;
      delete payload.department;
      if (editingUser) {
        delete payload.password;
        await apiRequest(`/users/${editingUser.id}`, getToken(), { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiRequest('/users', getToken(), { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowUserModal(false);
      loadUsers();
    } catch (e: any) { alert(e.message || '保存失败'); }
  };

  const deleteDepartment = async (id: string) => {
    if (!confirm('确定删除该部门？')) return;
    try {
      await apiRequest(`/departments/${id}`, getToken(), { method: 'DELETE' });
      loadDepartments();
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  const deleteRole = async (id: string) => {
    if (!confirm('确定删除该角色？')) return;
    try {
      await apiRequest(`/roles/${id}`, getToken(), { method: 'DELETE' });
      loadRoles();
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  const deleteUser = async (id: string) => {
    if (!confirm('确定删除该用户？')) return;
    try {
      await apiRequest(`/users/${id}`, getToken(), { method: 'DELETE' });
      loadUsers();
    } catch (e: any) { alert(e.message || '删除失败'); }
  };

  const openPermModal = async (role: any) => {
    setEditingRole(role);
    await loadPermissions();
    const roleDetail = await apiRequest(`/roles/${role.id}`, getToken());
    const perms = roleDetail?.permissions?.map((p: any) => p.permissionId) || [];
    setSelectedRolePerms(perms);
    setShowPermModal(true);
  };

  const savePermissions = async () => {
    try {
      await apiRequest(`/roles/${editingRole.id}/permissions`, getToken(), {
        method: 'PUT',
        body: JSON.stringify({ permissionIds: selectedRolePerms }),
      });
      setShowPermModal(false);
      alert('权限保存成功');
    } catch (e: any) { alert(e.message || '保存失败'); }
  };

  const togglePerm = (code: string) => {
    setSelectedRolePerms((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const toggleMenuPerms = (perms: any[]) => {
    const ids = perms.map((p) => p.id);
    const allSelected = ids.every((id) => selectedRolePerms.includes(id));
    setSelectedRolePerms((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids]))
    );
  };

  const renderDeptTree = (items: any[], level = 0) => {
    return items.map((item) => (
      <div key={item.id}>
        <div className="sysmgmt-row" style={{ paddingLeft: `${level * 24 + 12}px` }}>
          <span className="flex-1 font-medium">{item.name}</span>
          <span className="sysmgmt-code">{item.code}</span>
          <span className="text-xs text-gray-500">负责人 {item.manager?.displayName || '未设置'}</span>
          <span className="text-xs text-gray-500">用户 {item._count?.users || 0} / 客户 {item._count?.customers || 0}</span>
          <button className="sysmgmt-btn link" onClick={() => { setEditingDept(null); setNewDeptParent(item.id); setShowDeptModal(true); }}>+ 子部门</button>
          <button className="sysmgmt-btn link" onClick={() => { setNewDeptParent(''); setEditingDept(item); setShowDeptModal(true); }}>编辑</button>
          <button className="sysmgmt-btn link danger" onClick={() => deleteDepartment(item.id)}>删除</button>
        </div>
        {item.children?.length > 0 && renderDeptTree(item.children, level + 1)}
      </div>
    ));
  };

  return (
    <div className="sysmgmt">
      <h1 className="sysmgmt-title">系统管理</h1>
      <div className="sysmgmt-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`sysmgmt-tab ${activeTab === tab.key ? 'is-active' : ''}`}
            onClick={() => { setActiveTab(tab.key); setShowDeptModal(false); setShowRoleModal(false); setShowUserModal(false); setShowPermModal(false); }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 部门管理 */}
      {activeTab === 'departments' && (
        <div className="sysmgmt-panel">
          <div className="sysmgmt-panel-head">
            <h2 className="sysmgmt-panel-title">部门列表</h2>
            <button className="sysmgmt-btn primary" onClick={() => { setEditingDept(null); setNewDeptParent(''); setShowDeptModal(true); }}>
              + 新增部门
            </button>
          </div>
          {loading ? <div className="sysmgmt-empty">加载中...</div> : (
            <div className="sysmgmt-scroll">
              {departments.length === 0 ? <div className="sysmgmt-empty">暂无部门</div> : renderDeptTree(departments)}
            </div>
          )}
        </div>
      )}

      {/* 角色管理 */}
      {activeTab === 'roles' && (
        <div className="sysmgmt-panel">
          <div className="sysmgmt-panel-head">
            <h2 className="sysmgmt-panel-title">角色列表</h2>
            <div className="sysmgmt-actions">
              <button className="sysmgmt-btn ghost" onClick={() => apiRequest('/roles/permissions/init', getToken(), { method: 'POST' }).then(() => alert('权限初始化完成'))}>
                初始化权限
              </button>
              <button className="sysmgmt-btn primary" onClick={() => { setEditingRole(null); setShowRoleModal(true); }}>
                + 新增角色
              </button>
            </div>
          </div>
          <table className="sysmgmt-table">
            <thead>
              <tr>
                <th className="text-left py-3 px-4">角色编码</th>
                <th className="text-left py-3 px-4">角色名称</th>
                <th className="text-left py-3 px-4">数据权限</th>
                <th className="text-left py-3 px-4">用户数</th>
                <th className="text-left py-3 px-4">操作</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((role) => (
                <tr key={role.id}>
                  <td className="py-3 px-4">{role.code}</td>
                  <td className="py-3 px-4">{role.name}</td>
                  <td className="py-3 px-4">{role.dataScope === 'ALL' ? '全部' : role.dataScope === 'DEPARTMENT_AND_CHILDREN' ? '本部门及下级' : role.dataScope === 'DEPARTMENT' ? '本部门' : '仅本人'}</td>
                  <td className="py-3 px-4">{role._count?.userRoles || 0}</td>
                  <td className="py-3 px-4">
                    <button className="sysmgmt-btn link" onClick={() => openPermModal(role)}>配置权限</button>
                    <button className="sysmgmt-btn link" onClick={() => { setEditingRole(role); setShowRoleModal(true); }}>编辑</button>
                    <button className="sysmgmt-btn link danger" onClick={() => deleteRole(role.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 用户管理 */}
      {activeTab === 'users' && (
        <div className="sysmgmt-panel">
          <div className="sysmgmt-panel-head">
            <h2 className="sysmgmt-panel-title">用户列表</h2>
            <button className="sysmgmt-btn primary" onClick={() => { setEditingUser(null); setShowUserModal(true); }}>
              + 新增用户
            </button>
          </div>
          <table className="sysmgmt-table">
            <thead>
              <tr>
                <th className="text-left py-3 px-4">用户名</th>
                <th className="text-left py-3 px-4">姓名</th>
                <th className="text-left py-3 px-4">手机号</th>
                <th className="text-left py-3 px-4">部门</th>
                <th className="text-left py-3 px-4">角色</th>
                <th className="text-left py-3 px-4">状态</th>
                <th className="text-left py-3 px-4">操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="py-3 px-4">{user.username}</td>
                  <td className="py-3 px-4">{user.displayName}</td>
                  <td className="py-3 px-4">{user.phone || '-'}</td>
                  <td className="py-3 px-4">{user.department?.name || '-'}</td>
                  <td className="py-3 px-4">{user.userRoles?.map((r: any) => r.role.name).join(', ') || '-'}</td>
                  <td className="py-3 px-4">{user.status === 'ACTIVE' ? '正常' : '禁用'}</td>
                  <td className="py-3 px-4">
                    <button className="sysmgmt-btn link" onClick={() => { setEditingUser(user); setShowUserModal(true); }}>编辑</button>
                    <button className="sysmgmt-btn link danger" onClick={() => deleteUser(user.id)}>删除</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 部门弹窗 */}
      {showDeptModal && (
        <Modal title={editingDept ? '编辑部门' : '新增部门'} onClose={() => { setShowDeptModal(false); setNewDeptParent(''); }}>
          <DepartmentForm initial={editingDept || (newDeptParent ? { parentId: newDeptParent } : null)} departments={departments} users={users} onSubmit={saveDepartment} onCancel={() => { setShowDeptModal(false); setNewDeptParent(''); }} />
        </Modal>
      )}

      {/* 角色弹窗 */}
      {showRoleModal && (
        <Modal title={editingRole ? '编辑角色' : '新增角色'} onClose={() => setShowRoleModal(false)}>
          <RoleForm initial={editingRole} onSubmit={saveRole} onCancel={() => setShowRoleModal(false)} />
        </Modal>
      )}

      {/* 用户弹窗 */}
      {showUserModal && (
        <Modal title={editingUser ? '编辑用户' : '新增用户'} onClose={() => setShowUserModal(false)}>
          <UserForm initial={editingUser} departments={departments} roles={roles} onSubmit={saveUser} onCancel={() => setShowUserModal(false)} />
        </Modal>
      )}

      {/* 权限配置弹窗 */}
      {showPermModal && (
        <Modal title={`配置权限 - ${editingRole?.name}`} onClose={() => setShowPermModal(false)} wide>
          <div className="max-h-96 overflow-y-auto">
            {Object.entries(permissions).map(([menu, perms]: [string, any]) => (
              <div key={menu} className="sysmgmt-permgroup">
                <div className="sysmgmt-permgroup-title flex items-center justify-between">
                  <span>{menu}</span>
                  <button type="button" className="sysmgmt-btn link" onClick={() => toggleMenuPerms(perms)}>
                    {perms.every((p: any) => selectedRolePerms.includes(p.id)) ? '取消全选' : '全选'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {perms.map((p: any) => (
                    <label key={p.id} className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={selectedRolePerms.includes(p.id)} onChange={() => togglePerm(p.id)} />
                      <span className="text-sm">{p.name.split('-').pop()}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-end">
            <button className="sysmgmt-btn primary" onClick={savePermissions}>保存</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, children, onClose, wide }: any) {
  return (
    <div className="sysmgmt-overlay" onClick={onClose}>
      <div className={`sysmgmt-modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

function DepartmentForm({ initial, departments, users, onSubmit, onCancel }: any) {
  const [form, setForm] = useState({ name: '', code: '', parentId: '', managerId: '', sort: 0, remark: '', ...initial });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ ...form, parentId: form.parentId || undefined, managerId: form.managerId || undefined }); }}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">部门名称 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">部门编码 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">上级部门</label>
          <select className="w-full border rounded-lg px-3 py-2" value={form.parentId || ''} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
            <option value="">无（顶级部门）</option>
            {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">部门负责人</label>
          <select className="w-full border rounded-lg px-3 py-2" value={form.managerId || ''} onChange={(e) => setForm({ ...form, managerId: e.target.value })}>
            <option value="">不设置</option>
            {users.map((u: any) => <option key={u.id} value={u.id}>{u.displayName}（{u.username}）</option>)}
          </select>
          <p className="text-xs text-gray-500 mt-1">合同、发票审批默认由客户归属部门的负责人处理。</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">备注</label>
          <textarea className="w-full border rounded-lg px-3 py-2" value={form.remark || ''} onChange={(e) => setForm({ ...form, remark: e.target.value })} />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="sysmgmt-btn" onClick={onCancel}>取消</button>
        <button type="submit" className="sysmgmt-btn primary">保存</button>
      </div>
    </form>
  );
}

function RoleForm({ initial, onSubmit, onCancel }: any) {
  const [form, setForm] = useState({ code: '', name: '', description: '', dataScope: 'ALL', ...initial });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">角色编码 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required disabled={!!initial} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">角色名称 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">数据权限</label>
          <select className="w-full border rounded-lg px-3 py-2" value={form.dataScope} onChange={(e) => setForm({ ...form, dataScope: e.target.value })}>
            <option value="ALL">全部数据</option>
            <option value="DEPARTMENT_AND_CHILDREN">本部门及下级数据</option>
            <option value="DEPARTMENT">本部门数据</option>
            <option value="SELF">仅本人数据</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">多个角色时取最宽的一档；“仅本人”按客户负责人过滤，未设置负责人的历史客户按本部门兜底。</p>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">描述</label>
          <textarea className="w-full border rounded-lg px-3 py-2" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="sysmgmt-btn" onClick={onCancel}>取消</button>
        <button type="submit" className="sysmgmt-btn primary">保存</button>
      </div>
    </form>
  );
}

function UserForm({ initial, departments, roles, onSubmit, onCancel }: any) {
  // 编辑时回填已有角色，否则一保存就会把用户角色清空
  const initialRoleIds: string[] = initial?.userRoles?.map((ur: any) => ur.role?.id).filter(Boolean) || [];
  const [form, setForm] = useState({ username: '', password: '', displayName: '', phone: '', email: '', departmentId: '', status: 'ACTIVE', ...initial, roleIds: initialRoleIds });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ ...form, departmentId: form.departmentId || undefined });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">用户名 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required disabled={!!initial} />
        </div>
        {!initial && (
          <div>
            <label className="block text-sm font-medium mb-1">密码 *</label>
            <input type="password" className="w-full border rounded-lg px-3 py-2" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
        )}
        <div>
          <label className="block text-sm font-medium mb-1">姓名 *</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">手机号</label>
          <input className="w-full border rounded-lg px-3 py-2" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">邮箱</label>
          <input
            type="email"
            className="w-full border rounded-lg px-3 py-2"
            placeholder="选填，如 name@example.com"
            value={form.email || ''}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">部门</label>
          <select className="w-full border rounded-lg px-3 py-2" value={form.departmentId || ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
            <option value="">请选择部门</option>
            {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">角色</label>
          <div className="flex flex-wrap gap-2">
            {roles.map((r: any) => (
              <label key={r.id} className="sysmgmt-perm-item">
                <input type="checkbox" checked={form.roleIds?.includes(r.id)} onChange={(e) => {
                  const newRoles = e.target.checked ? [...(form.roleIds || []), r.id] : (form.roleIds || []).filter((id: string) => id !== r.id);
                  setForm({ ...form, roleIds: newRoles });
                }} />
                <span className="text-sm">{r.name}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="sysmgmt-btn" onClick={onCancel}>取消</button>
        <button type="submit" className="sysmgmt-btn primary">保存</button>
      </div>
    </form>
  );
}
