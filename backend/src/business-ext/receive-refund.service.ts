import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType, Prisma } from '@prisma/client';
import { NotificationService } from '../notification/notification.service';
import { CreateReceiveRefundDto, ApproveReceiveRefundDto } from './business-ext.dto';
import { generateBusinessNo } from '../common/utils/business-no';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';

@Injectable()
export class ReceiveRefundService {
  constructor(private prisma: PrismaService, private readonly notificationService: NotificationService, private readonly scope: AccessScopeService) {}

  async findAll(page = 1, pageSize = 20, customerId?: string, status?: string, receiveRecordId?: string, context?: AccessContext) {
    const where: any = {};
    const organizationIds = context ? await this.scope.getOrganizationIds(context) : undefined;
    if (organizationIds) where.customer = { agentId: { in: organizationIds } };
    if (customerId) where.customerId = customerId;
    if (status) where.status = status;
    if (receiveRecordId) where.receiveRecordId = receiveRecordId;
    const [items, total] = await Promise.all([
      this.prisma.receiveRefund.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, customerCode: true } },
          receiveRecord: { select: { id: true, receiveNo: true, amount: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.receiveRefund.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findOne(id: string) {
    const refund = await this.prisma.receiveRefund.findUnique({
      where: { id },
      include: { customer: true, receiveRecord: true },
    });
    if (!refund) throw new NotFoundException('退款申请不存在');
    return refund;
  }

  async create(dto: CreateReceiveRefundDto, userId: string) {
    const receiveRecord = await this.prisma.receiveRecord.findUnique({
      where: { id: dto.receiveRecordId },
    });
    if (!receiveRecord) throw new BadRequestException('收款单不存在');

    const postedAmount = Number(receiveRecord.postedAmount || 0);
    const refundedAmount = Number(receiveRecord.refundedAmount || 0);
    const availableRefund = postedAmount - refundedAmount;

    if (dto.amount > availableRefund) {
      throw new BadRequestException(`退款金额不能超过已入账未退款金额 ${availableRefund}`);
    }
    if (dto.amount <= 0) throw new BadRequestException('退款金额必须大于0');

    const refundNo = generateBusinessNo('TK');
    const created = await this.prisma.receiveRefund.create({
      data: { ...dto, refundNo, applicantId: userId },
      include: { customer: { select: { name: true, agentId: true } } },
    });
    void this.notificationService.createForRoles(['FINANCE', 'ADMIN', 'SUPER_ADMIN'], NotificationType.APPROVAL_TODO, '收款退款待审批', `${refundNo}｜${created.customer?.name || ''}｜${String(dto.amount)} 元`, '/receive-refunds', created.customer?.agentId || undefined).catch(() => undefined);
    return created;
  }

  async approve(id: string, userId: string, dto: ApproveReceiveRefundDto) {
    const refund = await this.prisma.receiveRefund.findUnique({ where: { id } });
    if (!refund) throw new NotFoundException('退款申请不存在');
    if (refund.status !== 'PENDING_APPROVAL') throw new BadRequestException('只有待审批状态可以审批');
    return this.prisma.receiveRefund.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approverId: userId,
        approvedAt: new Date(),
        remark: dto.remark || refund.remark,
      },
    });
  }

  async reject(id: string, userId: string, reason: string) {
    const refund = await this.prisma.receiveRefund.findUnique({ where: { id } });
    if (!refund) throw new NotFoundException('退款申请不存在');
    if (refund.status !== 'PENDING_APPROVAL') throw new BadRequestException('只有待审批状态可以驳回');
    return this.prisma.receiveRefund.update({
      where: { id },
      data: { status: 'REJECTED', remark: reason },
    });
  }

  async execute(id: string, userId: string) {
    const refund = await this.prisma.receiveRefund.findUnique({ where: { id } });
    if (!refund) throw new NotFoundException('退款申请不存在');
    if (refund.status !== 'APPROVED') throw new BadRequestException('只有已审批状态可以执行');

    return this.prisma.$transaction(async (tx) => {
      const record = await tx.receiveRecord.findUnique({ where: { id: refund.receiveRecordId } });
      if (!record) throw new NotFoundException('收款单不存在');
      const amount = new Prisma.Decimal(refund.amount);

      // 按原收款单对公/对私构成拆分退款，避免分类余额错位
      const publicAgg = await tx.receiveRecordDetail.aggregate({
        where: { receiveRecordId: refund.receiveRecordId, type: 'PUBLIC' },
        _sum: { amount: true },
      });
      const publicBase = new Prisma.Decimal(publicAgg._sum.amount ?? 0);
      const totalBase = Number(record.walletCreditAmount) > 0 ? new Prisma.Decimal(record.walletCreditAmount) : new Prisma.Decimal(record.postedAmount);
      const publicRefundRaw = totalBase.gt(0)
        ? amount.mul(publicBase).div(totalBase).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
        : new Prisma.Decimal(0);
      const publicRefund = Prisma.Decimal.min(publicRefundRaw, amount);
      const privateRefund = amount.sub(publicRefund);

      // 未开票额度只冲减对公部分，且不低于 0
      const unBilling = new Prisma.Decimal(record.unBillingAmount ?? 0);
      const unBillingCut = Prisma.Decimal.min(publicRefund, unBilling);

      await tx.receiveRecord.update({
        where: { id: refund.receiveRecordId },
        data: {
          refundedAmount: { increment: amount },
          unBillingAmount: { decrement: unBillingCut },
        },
      });

      if (refund.deductWallet) {
        const wallet = await tx.customerWallet.findFirst({
          where: { customerId: refund.customerId, walletType: 'FINANCE_V' },
        });
        if (!wallet) throw new BadRequestException('客户未配置财务V钱包');
        let running = new Prisma.Decimal(wallet.cashBalance);
        let publicBalance = new Prisma.Decimal(wallet.cashBalancePublic ?? 0);
        let privateBalance = new Prisma.Decimal(wallet.cashBalancePrivate ?? 0);
        const parts: Array<{ fundType: 'PUBLIC' | 'PRIVATE'; amount: Prisma.Decimal }> = [];
        if (publicRefund.gt(0)) parts.push({ fundType: 'PUBLIC', amount: publicRefund.negated() });
        if (privateRefund.gt(0)) parts.push({ fundType: 'PRIVATE', amount: privateRefund.negated() });
        for (const part of parts) {
          const before = running;
          const after = before.add(part.amount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          await tx.customerWalletTransaction.create({
            data: {
              transactionNo: generateBusinessNo('LS'),
              walletId: wallet.id,
              businessType: 'RECEIVE_REFUND',
              businessNo: refund.refundNo,
              changeAmount: part.amount,
              balanceBefore: before,
              balanceAfter: after,
              fundType: part.fundType,
              operatorId: userId,
              remark: `收款单退款 ${refund.refundNo}`,
            },
          });
          running = after;
          if (part.fundType === 'PUBLIC') publicBalance = publicBalance.add(part.amount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          else privateBalance = privateBalance.add(part.amount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        }
        await tx.customerWallet.update({
          where: { id: wallet.id },
          data: { cashBalance: running, cashBalancePublic: publicBalance, cashBalancePrivate: privateBalance },
        });
      }

      return tx.receiveRefund.update({
        where: { id },
        data: { status: 'EXECUTED', executedAt: new Date() },
      });
    });
  }

  async remove(id: string) {
    const refund = await this.prisma.receiveRefund.findUnique({ where: { id } });
    if (!refund) throw new NotFoundException('退款申请不存在');
    if (refund.status === 'EXECUTED') throw new BadRequestException('已执行的退款不能删除');
    await this.prisma.receiveRefund.delete({ where: { id } });
    return { success: true };
  }
}
