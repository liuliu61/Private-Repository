import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface AccessContext { sub: string; username: string; roles: string[]; permissions: string[]; departmentId?: string; organizationId?: string; }

@Injectable()
export class AccessScopeService {
  constructor(private readonly prisma: PrismaService) {}
  isSuperAdmin(context: AccessContext): boolean { return context.roles.includes('SUPER_ADMIN') || context.roles.includes('ADMIN'); }

  /**
   * 角色数据权限，取用户所有角色中最宽的一档：
   * ALL > DEPARTMENT_AND_CHILDREN > DEPARTMENT > SELF
   */
  async getDataScope(context: AccessContext): Promise<'ALL' | 'DEPARTMENT_AND_CHILDREN' | 'DEPARTMENT' | 'SELF'> {
    if (this.isSuperAdmin(context)) return 'ALL';
    const roles = await this.prisma.role.findMany({
      where: { userRoles: { some: { userId: context.sub } } },
      select: { dataScope: true },
    });
    const scopes = roles.map((role) => role.dataScope);
    if (scopes.includes('ALL')) return 'ALL';
    if (scopes.includes('DEPARTMENT_AND_CHILDREN')) return 'DEPARTMENT_AND_CHILDREN';
    if (scopes.includes('DEPARTMENT')) return 'DEPARTMENT';
    return 'SELF';
  }

  /**
   * 当前用户可见的部门 ID 集合。
   * 返回 undefined 表示不限部门（全部数据）；返回空数组表示无可见部门。
   */
  async getDepartmentScopeIds(context: AccessContext): Promise<string[] | undefined> {
    const scope = await this.getDataScope(context);
    if (scope === 'ALL') return undefined;
    if (!context.departmentId) return [];
    if (scope !== 'DEPARTMENT_AND_CHILDREN') return [context.departmentId];
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      WITH RECURSIVE dept_scope AS (
        SELECT id FROM departments WHERE id = ${context.departmentId}
        UNION SELECT d.id FROM departments d JOIN dept_scope s ON d.parent_id = s.id
      ) SELECT id FROM dept_scope
    `;
    return rows.map((row) => row.id);
  }

  /**
   * 客户列表/单据列表的部门过滤条件，可直接展开进 Prisma where。
   * SELF：只返回 ownerId = 当前用户的客户；DEPARTMENT/DEPARTMENT_AND_CHILDREN：按部门范围。
   */
  async customerScopeWhere(context: AccessContext): Promise<Record<string, any>> {
    const scope = await this.getDataScope(context);
    if (scope === 'ALL') return {};
    if (scope === 'SELF') {
      // 本人负责的客户；未设置负责人的历史客户按本部门兜底，避免上线后老数据全部不可见
      const fallback = context.departmentId
        ? [{ ownerId: null, departmentId: context.departmentId }]
        : [];
      return { OR: [{ ownerId: context.sub }, ...fallback] };
    }
    const departmentIds = await this.getDepartmentScopeIds(context);
    return { departmentId: { in: departmentIds || [] } };
  }
  canViewCustomerRebatePolicy(context: AccessContext): boolean { return this.isSuperAdmin(context) || context.roles.includes('FINANCE') || context.permissions.includes('FINANCE_REBATE_VIEW'); }
  canEditCustomerRebatePolicy(context: AccessContext): boolean { return this.isSuperAdmin(context) || context.roles.includes('FINANCE') || context.permissions.includes('FINANCE_REBATE_POLICY_EDIT'); }
  canFinance(context: AccessContext): boolean { return this.isSuperAdmin(context) || context.roles.includes('FINANCE') || context.permissions.includes('FINANCE_REBATE_CONFIRM'); }
  async getOrganizationIds(context: AccessContext): Promise<string[] | undefined> {
    if (this.isSuperAdmin(context)) return undefined;
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      WITH RECURSIVE visible AS (
        SELECT organization_id AS id FROM user_organizations WHERE user_id = ${context.sub}
        UNION SELECT o.id FROM organizations o JOIN visible v ON o.parent_id = v.id
      ) SELECT id FROM visible
    `;
    if (rows.length === 0) throw new ForbiddenException('当前用户未分配可访问的组织范围');
    return rows.map((row) => row.id);
  }
  /**
   * 审批权限：管理员、具备指定审批权限的用户，或客户归属部门的负责人。
   * 部门负责人只对自己的部门生效，避免跨部门审批。
   */
  async assertCanApproveCustomer(customerId: string, context: AccessContext, permissionCode?: string): Promise<void> {
    if (this.isSuperAdmin(context)) return;
    if (permissionCode && context.permissions.includes(permissionCode)) return;
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId }, select: { departmentId: true } });
    if (customer?.departmentId) {
      const department = await this.prisma.department.findUnique({ where: { id: customer.departmentId }, select: { managerId: true } });
      if (department?.managerId && department.managerId === context.sub) return;
    }
    throw new ForbiddenException('仅客户归属部门负责人或具备审批权限的用户可审批');
  }

  /** 按客户 ID 校验是否在当前数据权限内，防止绕过列表直接访问详情 */
  async assertCustomerAccess(customerId: string, context: AccessContext): Promise<void> {
    const scopeWhere = await this.customerScopeWhere(context);
    if (Object.keys(scopeWhere).length === 0) return;
    const visible = await this.prisma.customer.findFirst({ where: { id: customerId, ...scopeWhere }, select: { id: true } });
    if (!visible) throw new ForbiddenException('无权访问该客户数据');
  }

  async assertOrganizationAccess(organizationId: string, context: AccessContext): Promise<void> {
    const ids = await this.getOrganizationIds(context);
    if (ids && !ids.includes(organizationId)) throw new ForbiddenException('无权访问该组织数据');
  }
  async assertAccountAccess(accountId: string, context: AccessContext): Promise<void> {
    if (this.isSuperAdmin(context)) return;
    const account = await this.prisma.account.findUnique({ where: { id: accountId }, select: { organizationId: true } });
    if (!account) return;
    if (!account.organizationId) throw new ForbiddenException('该资金账户尚未配置数据归属，当前用户无权访问');
    await this.assertOrganizationAccess(account.organizationId, context);
  }

  /**
   * 解析「单一组织」类接口的归属组织。
   * 规则：显式指定 > 请求头当前组织 > 唯一可访问组织 > 系统内唯一可用组织；
   * 多组织且未指定时直接报错，绝不静默取第一个。
   */
  async resolveOrganizationId(context: AccessContext, requested?: string): Promise<string> {
    const ids = await this.getOrganizationIds(context);
    if (requested) {
      if (ids && !ids.includes(requested)) throw new ForbiddenException('无权访问该组织数据');
      const org = await this.prisma.organization.findFirst({ where: { id: requested, status: 'ACTIVE' }, select: { id: true } });
      if (!org) throw new NotFoundException('组织不存在或已停用');
      return requested;
    }
    if (context.organizationId) return context.organizationId;
    if (ids) {
      if (ids.length === 1) return ids[0];
      throw new BadRequestException({ success: false, code: 'ORGANIZATION_REQUIRED', message: '当前用户可访问多个组织，请先选择组织' });
    }
    const orgs = await this.prisma.organization.findMany({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'asc' }, select: { id: true } });
    if (orgs.length === 0) throw new BadRequestException({ success: false, code: 'ORGANIZATION_REQUIRED', message: '系统内暂无可用组织' });
    if (orgs.length === 1) return orgs[0].id;
    throw new BadRequestException({ success: false, code: 'ORGANIZATION_REQUIRED', message: '系统内存在多个组织，请先选择组织' });
  }
}
