import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';

type PendingType = 'CONTRACT' | 'INVOICE' | 'REFUND' | 'RECEIVE_REFUND' | 'FINANCIAL_ADJUSTMENT' | 'POLICY_CHANGE' | 'RECHARGE';

@Injectable()
export class ApprovalCenterService {
  constructor(private readonly prisma: PrismaService, private readonly scope: AccessScopeService) {}

  private async managedDepartmentIds(context: AccessContext): Promise<string[]> {
    const rows = await this.prisma.department.findMany({
      where: { managerId: context.sub },
      select: { id: true },
    });
    return rows.map((row: any) => row.id);
  }

  async pending(context: AccessContext) {
    const isAdmin = this.scope.isSuperAdmin(context);
    const organizationIds = await this.scope.getOrganizationIds(context);

    const canApproveContracts = isAdmin || context.permissions.includes('contracts:approve');
    const canApproveInvoices = isAdmin || context.permissions.includes('FINANCE_INVOICE_CONFIRM');
    const canApproveFinance = isAdmin || context.roles.includes('FINANCE') || context.permissions.includes('FINANCE_REFUND_APPROVE') || context.permissions.includes('FINANCE_ADJUST_APPROVE');
    const managedDepartmentIds = await this.managedDepartmentIds(context);

    const customerFilter = (allowAll: boolean): Record<string, any> => {
      const base: Record<string, any> = {};
      if (organizationIds) base.agentId = { in: organizationIds };
      if (!allowAll) {
        base.departmentId = managedDepartmentIds.length > 0 ? { in: managedDepartmentIds } : { in: [] };
      }
      return base;
    };

    const contractWhere: Record<string, any> = { status: 'PENDING_APPROVAL', customer: customerFilter(canApproveContracts) };
    const invoiceWhere: Record<string, any> = {
      status: 'REVIEWING',
      ...(organizationIds ? { organizationId: { in: organizationIds } } : {}),
      ...(canApproveInvoices
        ? {}
        : { customer: { departmentId: managedDepartmentIds.length > 0 ? { in: managedDepartmentIds } : { in: [] } } }),
    };

    const [contracts, invoices, contractHistory, invoiceHistory, refunds, receiveRefunds, adjustments, policyChanges, recharges] = await this.prisma.$transaction([
      this.prisma.customerContract.findMany({
        where: contractWhere,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'asc' },
        take: 100,
      }),
      this.prisma.invoice.findMany({
        where: invoiceWhere,
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'asc' },
        take: 100,
      }),
      this.prisma.customerContract.findMany({
        where: { approvedBy: context.sub, status: { in: ['ACTIVE', 'EXPIRING', 'EXPIRED', 'TERMINATED'] } },
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { approvedAt: 'desc' },
        take: 10,
      }),
      this.prisma.invoice.findMany({
        where: { reviewedBy: context.sub, status: { in: ['APPROVED', 'REJECTED'] } },
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { reviewedAt: 'desc' },
        take: 10,
      }),
      this.prisma.refund.findMany({ where: { status: 'PENDING', ...(canApproveFinance ? {} : { id: { in: [] } }), ...(organizationIds ? { organizationId: { in: organizationIds } } : {}) }, include: { customer: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, take: 100 }),
      this.prisma.receiveRefund.findMany({ where: { status: 'PENDING_APPROVAL', ...(canApproveFinance ? {} : { id: { in: [] } }), ...(organizationIds ? { customer: { agentId: { in: organizationIds } } } : {}) }, include: { customer: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, take: 100 }),
      this.prisma.financialAdjustment.findMany({ where: { status: 'DRAFT', ...(canApproveFinance ? {} : { id: { in: [] } }), ...(organizationIds ? { organizationId: { in: organizationIds } } : {}) }, orderBy: { createdAt: 'asc' }, take: 100 }),
      this.prisma.customerRebatePolicyChangeRequest.findMany({ where: { status: 'PENDING', ...(canApproveFinance ? {} : { id: { in: [] } }), ...(organizationIds ? { customer: { agentId: { in: organizationIds } } } : {}) }, include: { customer: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, take: 100 }),
      this.prisma.rechargeRequest.findMany({ where: { status: 'PENDING', ...(canApproveFinance ? {} : { id: { in: [] } }), ...(organizationIds ? { customer: { agentId: { in: organizationIds } } } : {}) }, include: { customer: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' }, take: 100 }),
    ]);

    const items = [
      ...contracts.map((row: any) => ({
        type: 'CONTRACT' as PendingType,
        id: row.id,
        no: row.contractNo,
        title: row.name,
        customer: row.customer?.name || '-',
        amount: row.amount?.toString(),
        createdAt: row.createdAt,
      })),
      ...invoices.map((row: any) => ({
        type: 'INVOICE' as PendingType,
        id: row.id,
        no: row.invoiceNo || row.businessNo || '-',
        title: row.invoiceTitle || '发票申请',
        customer: row.customer?.name || '-',
        amount: row.amount?.toString(),
        createdAt: row.createdAt,
      })),
      ...refunds.map((row: any) => ({ type: 'REFUND' as PendingType, id: row.id, no: row.refundNo, title: row.refundReason || '采购退款', customer: row.customer?.name || '-', amount: row.refundAmount?.toString(), createdAt: row.createdAt })),
      ...receiveRefunds.map((row: any) => ({ type: 'RECEIVE_REFUND' as PendingType, id: row.id, no: row.refundNo, title: row.reason || '收款退款', customer: row.customer?.name || '-', amount: row.amount?.toString(), createdAt: row.createdAt })),
      ...adjustments.map((row: any) => ({ type: 'FINANCIAL_ADJUSTMENT' as PendingType, id: row.id, no: row.adjustmentNo || '-', title: row.reason || '财务调整', customer: '-', amount: row.amount?.toString(), createdAt: row.createdAt })),
      ...policyChanges.map((row: any) => ({ type: 'POLICY_CHANGE' as PendingType, id: row.id, no: row.id.slice(0, 8), title: '返点政策变更', customer: row.customer?.name || '-', amount: undefined, createdAt: row.createdAt })),
      ...recharges.map((row: any) => ({ type: 'RECHARGE' as PendingType, id: row.id, no: row.requestNo, title: '推广账户充值', customer: row.customer?.name || '-', amount: row.amount?.toString(), createdAt: row.createdAt })),
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const history = [
      ...contractHistory.map((row: any) => ({
        type: 'CONTRACT' as PendingType,
        id: row.id,
        no: row.contractNo,
        title: row.name,
        customer: row.customer?.name || '-',
        result: row.status,
        handledAt: row.approvedAt,
      })),
      ...invoiceHistory.map((row: any) => ({
        type: 'INVOICE' as PendingType,
        id: row.id,
        no: row.invoiceNo || row.businessNo || '-',
        title: row.invoiceTitle || '发票申请',
        customer: row.customer?.name || '-',
        result: row.status,
        handledAt: row.reviewedAt,
      })),
    ]
      .filter((row) => row.handledAt)
      .sort((a, b) => new Date(b.handledAt as Date).getTime() - new Date(a.handledAt as Date).getTime())
      .slice(0, 10);

    return {
      counts: { contracts: contracts.length, invoices: invoices.length, refunds: refunds.length, receiveRefunds: receiveRefunds.length, adjustments: adjustments.length, policyChanges: policyChanges.length, recharges: recharges.length, total: contracts.length + invoices.length + refunds.length + receiveRefunds.length + adjustments.length + policyChanges.length + recharges.length },
      items,
      history,
    };
  }
}
