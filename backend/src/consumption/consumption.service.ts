import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PromotionTransactionBusinessType, RechargeRequestStatus } from '@prisma/client';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConsumptionListQueryDto, CreateConsumptionDto } from './consumption.dto';

@Injectable()
export class ConsumptionService {
  constructor(private readonly prisma: PrismaService, private readonly scope: AccessScopeService) {}

  /** 消耗数据直接取自客户账户币到账流水（含 C 端确认充值与后台手工充值），无需手工录入 */
  private async derivedRows(query: ConsumptionListQueryDto, context: AccessContext) {
    const orgIds = await this.scope.getOrganizationIds(context);
    const endDate = query.endDate ? new Date(`${query.endDate.slice(0, 10)}T23:59:59.999`) : undefined;
    const occurredAt = {
      ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
      ...(endDate ? { lte: endDate } : {}),
    };
    const requests = await this.prisma.promotionTransaction.findMany({
      where: {
        businessType: PromotionTransactionBusinessType.CUSTOMER_CREDIT,
        ...(query.startDate || endDate ? { occurredAt } : {}),
        promotionAccount: {
          ...(query.customerId ? { customerId: query.customerId } : {}),
          ...(orgIds ? { organizationId: { in: orgIds } } : {}),
        },
      },
      include: {
        promotionAccount: {
          select: {
            id: true,
            accountName: true,
            customerId: true,
            customer: { select: { id: true, name: true, customerCode: true } },
          },
        },
      },
      orderBy: { occurredAt: 'desc' },
    });

    return requests.map((row) => {
      const credit = new Prisma.Decimal(row.changeAmount);
      const customerRebate = new Prisma.Decimal(row.customerRebate ?? 0);
      const costRebate = new Prisma.Decimal(row.costRebate ?? 0);
      const customerFactor = new Prisma.Decimal(1).plus(customerRebate.div(100));
      const costFactor = new Prisma.Decimal(1).plus(costRebate.div(100));
      const cash = row.remitAmount
        ? new Prisma.Decimal(row.remitAmount)
        : customerRebate.lt(new Prisma.Decimal(0)) ? credit.mul(customerFactor) : credit.div(customerFactor);
      const costCash = costRebate.lt(new Prisma.Decimal(0)) ? credit.mul(costFactor) : credit.div(costFactor);
      const serviceCost = credit.sub(costCash);
      const profit = cash.sub(costCash);
      const round = (value: Prisma.Decimal) => value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      return {
        id: row.id,
        recordNo: row.businessNo || row.transactionNo,
        customerId: row.promotionAccount.customerId ?? '',
        customer: row.promotionAccount.customer,
        adAccount: { id: row.promotionAccount.id, accountName: row.promotionAccount.accountName },
        consumptionDate: row.occurredAt.toISOString(),
        creditAmount: round(credit).toFixed(2),
        cashAmount: round(cash).toFixed(2),
        rebateAmount: round(credit.sub(cash)).toFixed(2),
        serviceCost: round(serviceCost).toFixed(2),
        profitAmount: round(profit).toFixed(2),
        remark: row.remark,
      };
    });
  }

  async list(query: ConsumptionListQueryDto, context: AccessContext) {
    this.assertViewPermission(context);
    const rows = await this.derivedRows(query, context);
    const sum = (key: 'creditAmount' | 'cashAmount' | 'rebateAmount' | 'serviceCost' | 'profitAmount') =>
      rows.reduce((total, row) => total.add(new Prisma.Decimal(row[key])), new Prisma.Decimal(0)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2);
    const start = (query.page - 1) * query.pageSize;
    return {
      items: rows.slice(start, start + query.pageSize),
      total: rows.length,
      page: query.page,
      pageSize: query.pageSize,
      summary: {
        totalCredit: sum('creditAmount'),
        totalCash: sum('cashAmount'),
        totalRebate: sum('rebateAmount'),
        totalServiceCost: sum('serviceCost'),
        totalProfit: sum('profitAmount'),
      },
    };
  }

  async overview(query: ConsumptionListQueryDto, context: AccessContext) {
    this.assertViewPermission(context);
    const rows = await this.derivedRows(query, context);

    // 诊断信息：当前筛选无数据时，告诉前端是「没有到账流水」还是「时间范围不对」
    const orgIds = await this.scope.getOrganizationIds(context);
    const scopeWhere: Prisma.PromotionTransactionWhereInput = {
      businessType: PromotionTransactionBusinessType.CUSTOMER_CREDIT,
      promotionAccount: {
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(orgIds ? { organizationId: { in: orgIds } } : {}),
      },
    };
    const [availableCount, latest, pendingCount] = await Promise.all([
      this.prisma.promotionTransaction.count({ where: scopeWhere }),
      this.prisma.promotionTransaction.findFirst({ where: scopeWhere, orderBy: { occurredAt: 'desc' }, select: { occurredAt: true } }),
      query.customerId
        ? this.prisma.rechargeRequest.count({ where: { customerId: query.customerId, status: RechargeRequestStatus.PENDING } })
        : Promise.resolve(0),
    ]);

    const total = (key: 'creditAmount' | 'cashAmount' | 'rebateAmount' | 'serviceCost' | 'profitAmount') =>
      rows.reduce((sum, row) => sum.add(new Prisma.Decimal(row[key])), new Prisma.Decimal(0)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2);

    const byCustomer = new Map<string, { customerId: string; customerName: string; creditAmount: Prisma.Decimal; profit: Prisma.Decimal }>();
    const byDate = new Map<string, { creditAmount: Prisma.Decimal; profitAmount: Prisma.Decimal }>();
    for (const row of rows) {
      const customer = byCustomer.get(row.customerId) ?? { customerId: row.customerId, customerName: row.customer?.name || '未知客户', creditAmount: new Prisma.Decimal(0), profit: new Prisma.Decimal(0) };
      customer.creditAmount = customer.creditAmount.add(row.creditAmount);
      customer.profit = customer.profit.add(row.profitAmount);
      byCustomer.set(row.customerId, customer);

      const date = row.consumptionDate.slice(0, 10);
      const day = byDate.get(date) ?? { creditAmount: new Prisma.Decimal(0), profitAmount: new Prisma.Decimal(0) };
      day.creditAmount = day.creditAmount.add(row.creditAmount);
      day.profitAmount = day.profitAmount.add(row.profitAmount);
      byDate.set(date, day);
    }

    return {
      totalCredit: total('creditAmount'),
      totalCash: total('cashAmount'),
      totalRebate: total('rebateAmount'),
      totalServiceCost: total('serviceCost'),
      totalProfit: total('profitAmount'),
      recordCount: rows.length,
      availableCount,
      pendingCount,
      latestConsumptionDate: latest ? latest.occurredAt.toISOString() : null,
      topCustomers: [...byCustomer.values()]
        .sort((left, right) => right.creditAmount.comparedTo(left.creditAmount))
        .slice(0, 10)
        .map((row) => ({ customerId: row.customerId, customerName: row.customerName, creditAmount: row.creditAmount.toFixed(2), profit: row.profit.toFixed(2) })),
      dailyTrend: [...byDate.entries()]
        .sort((left, right) => right[0].localeCompare(left[0]))
        .slice(0, 30)
        .map(([date, value]) => ({ date, creditAmount: value.creditAmount.toFixed(2), profitAmount: value.profitAmount.toFixed(2) })),
    };
  }

  async create(dto: CreateConsumptionDto, context: AccessContext) {
    this.assertEditPermission(context);
    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId }, select: { id: true, name: true, agentId: true } });
    if (!customer) throw new NotFoundException({ success: false, code: 'CUSTOMER_NOT_FOUND', message: '客户不存在' });
    if (customer.agentId) await this.scope.assertOrganizationAccess(customer.agentId, context);

    const recordNo = await this.generateRecordNo();
    const profitAmount = dto.grossProfit ?? (dto.cashAmount || 0) - (dto.serviceCost || 0);

    return this.prisma.consumptionRecord.create({
      data: {
        recordNo,
        customerId: dto.customerId,
        organizationId: customer.agentId,
        adAccountId: dto.adAccountId,
        adSubjectId: dto.adSubjectId,
        consumptionDate: new Date(dto.consumptionDate),
        creditAmount: new Prisma.Decimal(dto.creditAmount),
        cashAmount: new Prisma.Decimal(dto.cashAmount ?? 0),
        rebateAmount: new Prisma.Decimal(dto.rebateAmount ?? 0),
        serviceCost: new Prisma.Decimal(dto.serviceCost ?? 0),
        profitAmount: new Prisma.Decimal(profitAmount),
        remark: dto.remark,
        createdBy: context.sub,
      },
      include: { customer: { select: { id: true, name: true, customerCode: true } } },
    });
  }

  async delete(id: string, context: AccessContext) {
    this.assertEditPermission(context);
    const record = await this.prisma.consumptionRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException({ success: false, code: 'CONSUMPTION_NOT_FOUND', message: '消耗记录不存在' });
    await this.prisma.consumptionRecord.delete({ where: { id } });
    return { success: true, id };
  }

  private async generateRecordNo(): Promise<string> {
    const prefix = 'CR';
    const date = new Date();
    const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const count = await this.prisma.consumptionRecord.count({ where: { recordNo: { startsWith: `${prefix}${dateStr}` } } });
    return `${prefix}${dateStr}${String(count + 1).padStart(4, '0')}`;
  }

  private assertViewPermission(context: AccessContext): void {
    if (!this.scope.canViewCustomerRebatePolicy(context)) this.throwPermissionDenied();
  }

  private assertEditPermission(context: AccessContext): void {
    if (!this.scope.canEditCustomerRebatePolicy(context)) this.throwPermissionDenied();
  }

  private throwPermissionDenied(): never {
    throw new ForbiddenException({ success: false, code: 'PERMISSION_DENIED', message: '无权操作消耗分析' });
  }
}
