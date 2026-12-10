import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InvoiceTaskStatus, NotificationType, Prisma, ReceiveRecordStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';
import { NotificationService } from '../notification/notification.service';
import { moneyToString, toMoney } from '../cashflow/utils/money.util';
import { PrismaService } from '../prisma/prisma.service';
import { CompleteInvoiceTaskDto, CreateCustomerInvoiceProfileDto, CreateInvoiceTaskDto, InvoiceTaskQueryDto, InvoiceTaskRejectDto, InvoiceTaskReviewDto, UpdateCustomerInvoiceProfileDto, UpdateInvoiceTaskDto } from './business.dto';

@Injectable()
export class PublicInvoiceTaskService {
  constructor(private readonly prisma: PrismaService, private readonly scope: AccessScopeService, private readonly notificationService: NotificationService) {}

  async createTask(dto: CreateInvoiceTaskDto, context: AccessContext) {
    this.assertManage(context);
    const customer = await this.assertCustomer(dto.customerId, context);
    const amount = toMoney(dto.invoiceAmount, '需开票金额');
    if (amount.lte(0)) throw new BadRequestException('需开票金额必须大于0');
    const publicAmount = dto.publicAmount ? toMoney(dto.publicAmount, '对公入账金额') : amount;
    if (publicAmount.lte(0)) throw new BadRequestException('对公入账金额必须大于0');
    if (amount.gt(publicAmount)) throw new BadRequestException('需开票金额不能超过对公入账金额');
    if (dto.receiveRecordId) await this.assertReceiveSource(dto.receiveRecordId, customer.id, amount, context);
    const profile = await this.resolveProfile(dto.customerId, dto.invoiceProfileId, context);
    const snapshot = profile ? { titleName: profile.titleName, taxpayerCode: profile.taxpayerCode, address: profile.address, phone: profile.phone, bankName: profile.bankName, bankAccount: profile.bankAccount, invoiceContent: profile.defaultInvoiceContent } : {};
    const task = await this.prisma.invoiceTask.create({ data: { taskNo: this.generateInvoiceTaskNo(), organizationId: customer.agentId!, customerId: customer.id, receiveRecordId: dto.receiveRecordId || null, publicAmount, invoiceAmount: amount, invoiceProfileId: dto.invoiceProfileId || null, payerAccount: dto.payerAccount?.trim() || null, ...snapshot, remark: dto.remark?.trim() || null, createdBy: context.sub }, include: this.include() });
    await this.audit(this.prisma, context, customer.agentId!, task.id, 'INVOICE_TASK_CREATE', null, { invoiceAmount: moneyToString(amount), publicAmount: moneyToString(publicAmount), customerId: customer.id, receiveRecordId: dto.receiveRecordId || null });
    return this.view(task);
  }

  async list(query: InvoiceTaskQueryDto, context: AccessContext) {
    this.assertView(context);
    const organizationIds = await this.scope.getOrganizationIds(context);
    const where: Prisma.InvoiceTaskWhereInput = {
      organizationId: organizationIds ? { in: organizationIds } : undefined,
      createdBy: this.canProcessAllTasks(context) ? undefined : context.sub,
      customerId: query.customerId,
      status: query.status,
      OR: query.keyword ? [{ taskNo: { contains: query.keyword } }, { payerName: { contains: query.keyword } }, { payerAccount: { contains: query.keyword } }] : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.invoiceTask.findMany({ where, include: this.include(), orderBy: [{ createdAt: 'desc' }, { taskNo: 'desc' }], skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.invoiceTask.count({ where }),
    ]);
    return { items: items.map((row) => this.view(row)), total, page: query.page, pageSize: query.pageSize };
  }

  async get(id: string, context: AccessContext) {
    this.assertView(context);
    const row = await this.findTask(id, context);
    this.assertTaskOwnerOrFinance(row, context);
    const auditLogs = await this.prisma.auditLog.findMany({ where: { businessType: 'PUBLIC_INVOICE_TASK', businessId: id }, orderBy: { createdAt: 'asc' } });
    return { ...this.view(row), auditLogs };
  }

  async listProfiles(customerId: string, context: AccessContext) {
    this.assertView(context);
    await this.assertCustomer(customerId, context);
    return this.prisma.customerInvoiceProfile.findMany({ where: { customerId }, orderBy: [{ enabled: 'desc' }, { isDefault: 'desc' }, { createdAt: 'desc' }] });
  }

  async createProfile(customerId: string, dto: CreateCustomerInvoiceProfileDto, context: AccessContext) {
    this.assertManage(context);
    await this.assertCustomer(customerId, context);
    return this.prisma.$transaction(async (tx) => {
      const data = this.profileData(dto);
      if (data.isDefault) await tx.customerInvoiceProfile.updateMany({ where: { customerId, isDefault: true }, data: { isDefault: false } });
      return tx.customerInvoiceProfile.create({ data: { customerId, ...data } });
    });
  }

  async updateProfile(customerId: string, id: string, dto: UpdateCustomerInvoiceProfileDto, context: AccessContext) {
    this.assertManage(context);
    await this.assertCustomer(customerId, context);
    const profile = await this.prisma.customerInvoiceProfile.findUnique({ where: { id } });
    if (!profile || profile.customerId !== customerId) throw new NotFoundException('开票信息不存在');
    return this.prisma.$transaction(async (tx) => {
      const data = this.profileData(dto);
      if (data.isDefault) await tx.customerInvoiceProfile.updateMany({ where: { customerId, isDefault: true, id: { not: id } }, data: { isDefault: false } });
      return tx.customerInvoiceProfile.update({ where: { id }, data });
    });
  }

  async deleteProfile(customerId: string, id: string, context: AccessContext) {
    this.assertManage(context);
    await this.assertCustomer(customerId, context);
    const profile = await this.prisma.customerInvoiceProfile.findUnique({ where: { id }, include: { _count: { select: { invoiceTasks: true } } } });
    if (!profile || profile.customerId !== customerId) throw new NotFoundException('开票信息不存在');
    if (profile._count.invoiceTasks > 0) throw new ConflictException('开票信息已被历史任务引用，不能删除');
    await this.prisma.customerInvoiceProfile.delete({ where: { id } });
    return { id };
  }

  async update(id: string, dto: UpdateInvoiceTaskDto, context: AccessContext) {
    this.assertManage(context);
    const task = await this.findTask(id, context);
    this.assertTaskOwnerOrFinance(task, context);
    const editableStatuses: InvoiceTaskStatus[] = [InvoiceTaskStatus.PENDING, InvoiceTaskStatus.REJECTED];
    if (!editableStatuses.includes(task.status)) throw new ConflictException('当前状态不允许修改开票任务');
    const amount = toMoney(dto.invoiceAmount, '需开票金额');
    if (amount.lte(0) || amount.gt(task.publicAmount)) throw new BadRequestException('需开票金额必须大于0且不能超过对公入账金额');
    if (task.receiveRecordId) await this.assertReceiveSource(task.receiveRecordId, task.customerId, amount, context);
    const snapshot = await this.resolveProfile(task.customerId, dto.invoiceProfileId, context);
    const updated = await this.prisma.invoiceTask.update({ where: { id }, data: { invoiceAmount: amount, invoiceProfileId: dto.invoiceProfileId === undefined ? task.invoiceProfileId : dto.invoiceProfileId || null, ...this.taskSnapshot(snapshot, dto) }, include: this.include() });
    await this.audit(this.prisma, context, updated.organizationId, id, 'INVOICE_TASK_UPDATE', { status: task.status, invoiceAmount: moneyToString(task.invoiceAmount) }, { invoiceAmount: moneyToString(amount) });
    return this.view(updated);
  }

  async submit(id: string, context: AccessContext) {
    this.assertManage(context);
    return this.prisma.$transaction(async (tx) => {
      const task = await this.lockTask(tx, id, context);
      this.assertTaskOwnerOrFinance(task, context);
      if (task.status === InvoiceTaskStatus.REVIEWING) return { idempotent: true, task: this.view(task) };
      const submittableStatuses: InvoiceTaskStatus[] = [InvoiceTaskStatus.PENDING, InvoiceTaskStatus.REJECTED];
      if (!submittableStatuses.includes(task.status)) throw new ConflictException('当前状态不允许提交审核');
      if (task.receiveRecordId) await this.moveReceiveAllocation(tx, task.receiveRecordId, new Prisma.Decimal(task.invoiceAmount), 'occupy');
      const updated = await tx.invoiceTask.update({ where: { id }, data: { status: InvoiceTaskStatus.REVIEWING, submittedAt: new Date(), rejectReason: null }, include: this.include() });
      await this.audit(tx, context, updated.organizationId, id, 'INVOICE_TASK_SUBMIT', { status: task.status }, { status: updated.status });
      void this.notificationService.createForRoles(['FINANCE', 'ADMIN', 'SUPER_ADMIN'], NotificationType.APPROVAL_TODO, '开票任务待审核', `${updated.taskNo}｜${updated.titleName || updated.payerName || '开票任务'}｜${updated.invoiceAmount} 元`, '/invoices', updated.organizationId).catch(() => undefined);
      return { idempotent: false, task: this.view(updated) };
    });
  }

  async approve(id: string, dto: InvoiceTaskReviewDto, context: AccessContext) {
    this.assertReview(context);
    return this.prisma.$transaction(async (tx) => {
      const task = await this.lockTask(tx, id, context);
      if (task.status !== InvoiceTaskStatus.PENDING && task.status !== InvoiceTaskStatus.REVIEWING) throw new ConflictException('只有待开票或审核中的开票任务可以审核通过');
      if (task.receiveRecordId) {
        const amount = new Prisma.Decimal(task.invoiceAmount);
        if (task.status === InvoiceTaskStatus.PENDING) await this.moveReceiveAllocation(tx, task.receiveRecordId, amount, 'occupy');
        await this.moveReceiveAllocation(tx, task.receiveRecordId, amount, 'settle');
      }
      const updated = await tx.invoiceTask.update({ where: { id }, data: { status: InvoiceTaskStatus.APPROVED, reviewedBy: context.sub, reviewedAt: new Date(), approvalRemark: dto.approvalRemark?.trim() || null }, include: this.include() });
      await this.audit(tx, context, updated.organizationId, id, 'INVOICE_TASK_APPROVE', { status: task.status }, { status: updated.status, approvalRemark: updated.approvalRemark });
      return this.view(updated);
    });
  }

  async reject(id: string, dto: InvoiceTaskRejectDto, context: AccessContext) {
    this.assertReview(context);
    return this.prisma.$transaction(async (tx) => {
      const task = await this.lockTask(tx, id, context);
      if (task.status !== InvoiceTaskStatus.PENDING && task.status !== InvoiceTaskStatus.REVIEWING) throw new ConflictException('只有待开票或审核中的开票任务可以驳回');
      if (task.receiveRecordId && task.status === InvoiceTaskStatus.REVIEWING) await this.moveReceiveAllocation(tx, task.receiveRecordId, new Prisma.Decimal(task.invoiceAmount), 'release');
      const updated = await tx.invoiceTask.update({ where: { id }, data: { status: InvoiceTaskStatus.REJECTED, reviewedBy: context.sub, reviewedAt: new Date(), rejectReason: dto.rejectReason.trim() }, include: this.include() });
      await this.audit(tx, context, updated.organizationId, id, 'INVOICE_TASK_REJECT', { status: task.status }, { status: updated.status, rejectReason: updated.rejectReason });
      return this.view(updated);
    });
  }

  async revoke(id: string, context: AccessContext) {
    return this.prisma.$transaction(async (tx) => {
      const task = await this.lockTask(tx, id, context);
      if (task.status !== InvoiceTaskStatus.REVIEWING || task.createdBy !== context.sub) throw new ForbiddenException('只有创建人可以撤回审核中的开票任务');
      if (task.receiveRecordId) await this.moveReceiveAllocation(tx, task.receiveRecordId, new Prisma.Decimal(task.invoiceAmount), 'release');
      const updated = await tx.invoiceTask.update({ where: { id }, data: { status: InvoiceTaskStatus.PENDING }, include: this.include() });
      await this.audit(tx, context, updated.organizationId, id, 'INVOICE_TASK_REVOKE', { status: task.status }, { status: updated.status });
      return this.view(updated);
    });
  }

  async complete(id: string, dto: CompleteInvoiceTaskDto, context: AccessContext) {
    this.assertComplete(context);
    return this.prisma.$transaction(async (tx) => {
      const task = await this.lockTask(tx, id, context);
      if (task.status !== InvoiceTaskStatus.APPROVED) throw new ConflictException('只有待完成开票的任务可以完成');
      const amount = toMoney(dto.amount, '实际开票金额');
      if (amount.lte(0)) throw new BadRequestException('实际开票金额必须大于0');
      if (task.receiveRecordId) await this.moveReceiveAllocation(tx, task.receiveRecordId, amount, 'adjust');
      const detail = await tx.invoiceDetail.create({ data: { invoiceTaskId: id, amount, invoiceType: dto.invoiceType, invoiceCode: dto.invoiceCode?.trim() || null, invoiceDate: dto.invoiceDate ? new Date(dto.invoiceDate) : null, invoiceContent: dto.invoiceContent?.trim() || task.invoiceContent || null, remark: dto.remark?.trim() || null, invoiceUrl: dto.invoiceUrl?.trim() || null, imageUrl: dto.imageUrl?.trim() || null, createdBy: context.sub } });
      const updated = await tx.invoiceTask.update({ where: { id }, data: { status: InvoiceTaskStatus.COMPLETED, completedBy: context.sub, completedAt: new Date() }, include: this.include() });
      await this.audit(tx, context, updated.organizationId, id, 'INVOICE_TASK_COMPLETE', { status: task.status }, { status: updated.status, invoiceDetailId: detail.id, note: '完成开票' });
      return this.view(updated);
    });
  }

  private generateInvoiceTaskNo() { return `IT${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`; }

  /** 校验收款单可开票额度（开票中 + 已开票之外的部分） */
  private async assertReceiveSource(receiveRecordId: string, customerId: string, amount: Prisma.Decimal, context: AccessContext) {
    const receive = await this.prisma.receiveRecord.findUnique({ where: { id: receiveRecordId } });
    if (!receive) throw new NotFoundException('收款单不存在');
    await this.scope.assertOrganizationAccess(receive.organizationId, context);
    if (receive.status !== ReceiveRecordStatus.CONFIRMED) throw new ConflictException('只有已确认的收款单才能开票');
    if (receive.customerId !== customerId) throw new ConflictException('收款单客户与开票客户不一致');
    const available = new Prisma.Decimal(receive.amount).sub(receive.billedAmount ?? 0).sub(receive.billingAmount ?? 0);
    if (amount.gt(available)) throw new ConflictException(`需开票金额不能大于该收款单可开票金额（剩余 ${moneyToString(available)} 元）`);
    return receive;
  }

  private async lockReceiveRecord(tx: Prisma.TransactionClient, receiveRecordId: string) {
    await tx.$queryRaw(Prisma.sql`SELECT id FROM receive_records WHERE id = ${receiveRecordId} FOR UPDATE`);
    const receive = await tx.receiveRecord.findUnique({ where: { id: receiveRecordId } });
    if (!receive) throw new NotFoundException('收款单不存在');
    return receive;
  }

  /** occupy=提交审核占用额度；settle=审核通过转入已开票；release=驳回/撤回释放；adjust=完成开票时按实际金额校正 */
  private async moveReceiveAllocation(tx: Prisma.TransactionClient, receiveRecordId: string, amount: Prisma.Decimal, action: 'occupy' | 'settle' | 'release' | 'adjust') {
    const receive = await this.lockReceiveRecord(tx, receiveRecordId);
    const billed = new Prisma.Decimal(receive.billedAmount ?? 0);
    const billing = new Prisma.Decimal(receive.billingAmount ?? 0);
    const unBilling = new Prisma.Decimal(receive.unBillingAmount ?? 0);
    if (action === 'occupy') {
      const available = new Prisma.Decimal(receive.amount).sub(billed).sub(billing);
      if (amount.gt(available)) throw new ConflictException(`开票金额超过收款单可开票额度（剩余 ${moneyToString(available)} 元）`);
      await tx.receiveRecord.update({ where: { id: receive.id }, data: { billingAmount: billing.add(amount), unBillingAmount: unBilling.sub(amount) } });
    } else if (action === 'settle') {
      if (amount.gt(billing)) throw new ConflictException('开票中金额不足，无法审核通过');
      await tx.receiveRecord.update({ where: { id: receive.id }, data: { billingAmount: billing.sub(amount), billedAmount: billed.add(amount) } });
    } else if (action === 'release') {
      if (amount.gt(billing)) throw new ConflictException('开票中金额不足，无法释放额度');
      await tx.receiveRecord.update({ where: { id: receive.id }, data: { billingAmount: billing.sub(amount), unBillingAmount: unBilling.add(amount) } });
    } else {
      // 已开票金额按实际开票金额校正；差额从待开票额度中补/退
      const diff = amount.sub(billed);
      if (diff.gt(0)) {
        const available = new Prisma.Decimal(receive.amount).sub(billed).sub(billing);
        if (diff.gt(available)) throw new ConflictException(`实际开票金额超过收款单可开票额度（剩余 ${moneyToString(available)} 元）`);
        await tx.receiveRecord.update({ where: { id: receive.id }, data: { billedAmount: amount, unBillingAmount: unBilling.sub(diff) } });
      } else if (diff.lt(0)) {
        await tx.receiveRecord.update({ where: { id: receive.id }, data: { billedAmount: amount, unBillingAmount: unBilling.add(diff.abs()) } });
      }
    }
  }

  private include() { return { customer: { select: { id: true, name: true, customerCode: true } }, receiveRecord: { select: { id: true, receiveNo: true, amount: true, billedAmount: true, billingAmount: true, unBillingAmount: true, receivedAt: true } }, invoiceProfile: true, receiveRecordDetail: { include: { receiveRecord: { include: { bankTransaction: { select: { transactionNo: true, counterpartyName: true, counterpartyAccount: true } } } } } }, creator: { select: { id: true, displayName: true } }, reviewer: { select: { id: true, displayName: true } }, completer: { select: { id: true, displayName: true } }, invoiceDetails: { orderBy: { createdAt: 'asc' } } } as const; }
  private async findTask(id: string, context: AccessContext) { const task = await this.prisma.invoiceTask.findUnique({ where: { id }, include: this.include() }); if (!task) throw new NotFoundException('开票任务不存在'); await this.scope.assertOrganizationAccess(task.organizationId, context); return task; }
  private async lockTask(tx: Prisma.TransactionClient, id: string, context: AccessContext) { await tx.$queryRaw(Prisma.sql`SELECT id FROM invoice_tasks WHERE id = ${id} FOR UPDATE`); const task = await tx.invoiceTask.findUnique({ where: { id }, include: this.include() }); if (!task) throw new NotFoundException('开票任务不存在'); await this.scope.assertOrganizationAccess(task.organizationId, context); return task; }
  private async assertCustomer(customerId: string, context: AccessContext) { const customer = await this.prisma.customer.findUnique({ where: { id: customerId } }); if (!customer) throw new NotFoundException('客户不存在'); if (!customer.agentId) throw new ForbiddenException('客户未配置组织归属'); await this.scope.assertOrganizationAccess(customer.agentId, context); return customer; }
  private async resolveProfile(customerId: string, profileId: string | undefined, context: AccessContext) { if (profileId === undefined) return undefined; if (!profileId) return null; const profile = await this.prisma.customerInvoiceProfile.findUnique({ where: { id: profileId } }); if (!profile || profile.customerId !== customerId) throw new NotFoundException('开票信息不存在'); await this.assertCustomer(customerId, context); return profile; }
  private profileData(dto: CreateCustomerInvoiceProfileDto) { return { titleName: dto.titleName.trim(), taxpayerCode: dto.taxpayerCode?.trim() || null, address: dto.address?.trim() || null, phone: dto.phone?.trim() || null, bankName: dto.bankName?.trim() || null, bankAccount: dto.bankAccount?.trim() || null, defaultInvoiceContent: dto.defaultInvoiceContent?.trim() || null, isDefault: dto.isDefault ?? false, enabled: dto.enabled ?? true }; }
  private taskSnapshot(profile: any, dto: UpdateInvoiceTaskDto) { const base: Record<string, string | null | undefined> = profile === undefined ? {} : profile ? { titleName: profile.titleName, taxpayerCode: profile.taxpayerCode, address: profile.address, phone: profile.phone, bankName: profile.bankName, bankAccount: profile.bankAccount, invoiceContent: profile.defaultInvoiceContent } : { titleName: null, taxpayerCode: null, address: null, phone: null, bankName: null, bankAccount: null, invoiceContent: null }; return { ...base, titleName: dto.titleName?.trim() ?? base.titleName, taxpayerCode: dto.taxpayerCode?.trim() ?? base.taxpayerCode, address: dto.address?.trim() ?? base.address, phone: dto.phone?.trim() ?? base.phone, bankName: dto.bankName?.trim() ?? base.bankName, bankAccount: dto.bankAccount?.trim() ?? base.bankAccount, invoiceContent: dto.invoiceContent?.trim() ?? base.invoiceContent, remark: dto.remark?.trim() ?? undefined }; }
  private view(row: any) { return { ...row, publicAmount: moneyToString(row.publicAmount), invoiceAmount: moneyToString(row.invoiceAmount), invoiceDetails: row.invoiceDetails?.map((detail: any) => ({ ...detail, amount: moneyToString(detail.amount) })) }; }
  private canProcessAllTasks(context: AccessContext) { return this.scope.isSuperAdmin(context) || context.roles.includes('FINANCE') || context.permissions.includes('FINANCE_INVOICE_CONFIRM') || context.permissions.includes('FINANCE_INVOICE_COMPLETE'); }
  private assertTaskOwnerOrFinance(task: { createdBy: string }, context: AccessContext) { if (!this.canProcessAllTasks(context) && task.createdBy !== context.sub) throw new ForbiddenException('只能操作自己的开票任务'); }
  private assertView(context: AccessContext) { if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE') && !context.permissions.includes('FINANCE_INVOICE_VIEW') && !context.permissions.includes('FINANCE_INVOICE_CREATE') && !context.permissions.includes('FINANCE_INVOICE_EDIT')) throw new ForbiddenException('无权查看开票任务'); }
  private assertManage(context: AccessContext) { if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE') && !context.permissions.includes('FINANCE_INVOICE_CREATE') && !context.permissions.includes('FINANCE_INVOICE_EDIT')) throw new ForbiddenException('无权维护开票任务'); }
  private assertReview(context: AccessContext) { if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE') && !context.permissions.includes('FINANCE_INVOICE_CONFIRM')) throw new ForbiddenException('无权审核开票任务'); }
  private assertComplete(context: AccessContext) { if (!this.scope.isSuperAdmin(context) && !context.permissions.includes('FINANCE_INVOICE_COMPLETE')) throw new ForbiddenException('无权完成开票'); }
  private async audit(tx: Prisma.TransactionClient | PrismaService, context: AccessContext, organizationId: string, taskId: string, action: string, beforeData: unknown, afterData: unknown) { await tx.auditLog.create({ data: { operatorId: context.sub, organizationId, actionType: action, businessType: 'PUBLIC_INVOICE_TASK', businessId: taskId, beforeData: beforeData as Prisma.InputJsonValue, afterData: afterData as Prisma.InputJsonValue, result: 'SUCCESS' } }); }
}
