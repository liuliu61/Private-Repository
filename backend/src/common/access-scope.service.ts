import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface AccessContext { sub: string; username: string; roles: string[]; permissions: string[]; departmentId?: string; organizationId?: string; }

@Injectable()
export class AccessScopeService {
  constructor(private readonly prisma: PrismaService) {}
  isSuperAdmin(context: AccessContext): boolean { return context.roles.includes('SUPER_ADMIN') || context.roles.includes('ADMIN'); }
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
