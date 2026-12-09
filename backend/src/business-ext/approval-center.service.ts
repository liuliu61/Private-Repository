import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';

type PendingType = 'CONTRACT' | 'INVOICE';

@Injectable()
export class ApprovalCenterService {
  constructor(private readonly prisma: PrismaService, private readonly scope: AccessScopeService) {}

  private async managedDepartmentIds(context: AccessContext): Promise<string[]> {
    const rows = await this.prisma.department.findMany({
      where: { managerId: context.sub },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async pending(context: AccessContext) {
    const isAdmin = this.scope.isSuperAdmin(context);
    const organizationIds = await this.scope.getOrganizationIds(context);

    const canApproveContracts = isAdmin || context.permissions.includes('contracts:approve');
    const canApproveInvoices = isAdmin || context.permissions.includes('FINANCE_INVOICE_CONFIRM');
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

    const [contracts, invoices, contractHistory, invoiceHistory] = await this.prisma.$transaction([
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
    ]);

    const items = [
      ...contracts.map((row) => ({
        type: 'CONTRACT' as PendingType,
        id: row.id,
        no: row.contractNo,
        title: row.name,
        customer: row.customer?.name || '-',
        amount: row.amount?.toString(),
        createdAt: row.createdAt,
      })),
      ...invoices.map((row) => ({
        type: 'INVOICE' as PendingType,
        id: row.id,
        no: row.invoiceNo || row.businessNo || '-',
        title: row.invoiceTitle || '发票申请',
        customer: row.customer?.name || '-',
        amount: row.amount?.toString(),
        createdAt: row.createdAt,
      })),
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const history = [
      ...contractHistory.map((row) => ({
        type: 'CONTRACT' as PendingType,
        id: row.id,
        no: row.contractNo,
        title: row.name,
        customer: row.customer?.name || '-',
        result: row.status,
        handledAt: row.approvedAt,
      })),
      ...invoiceHistory.map((row) => ({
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
      counts: { contracts: contracts.length, invoices: invoices.length, total: contracts.length + invoices.length },
      items,
      history,
    };
  }
}
