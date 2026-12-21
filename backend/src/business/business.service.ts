import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, AccountType, AccountUnit, OrganizationStatus, Prisma, PurchaseOrderStatus, RebateRuleStatus, ReconciliationStatus, RechargeRequestStatus, SettlementStatus, SupplierPlatform, PromotionTransactionBusinessType, TransactionBusinessType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AccessContext, AccessScopeService } from '../common/access-scope.service';
import { toMoney } from '../cashflow/utils/money.util';
import { moneyToString } from '../cashflow/utils/money.util';
import { CreateAccountDto, CreateAdAccountDto, CreateAdSubjectDto, CreateCustomerDto, CreateCustomerPolicyDto, CreateOrganizationDto, CreateSettlementDto, CreateSupplierAccountDto, CreateSupplierDto, CreateSupplierPolicyDto, ListQueryDto, ReconciliationQueryDto, UpdateAccountDto, UpdateCustomerDto, UpdateCustomerSalesPersonDto, UpdateOrganizationDto } from './business.dto';

const zero = () => new Prisma.Decimal(0);
const money = (value?: string) => toMoney(value ?? '0', '金额');

@Injectable()
export class BusinessService {
  constructor(private readonly prisma: PrismaService, private readonly scope: AccessScopeService) {}

  async listOrganizations(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const rows = await this.prisma.organization.findMany({ where: { id: ids ? { in: ids } : undefined, type: query.type, status: OrganizationStatus.ACTIVE }, orderBy: { createdAt: 'desc' } });
    return rows;
  }

  async createOrganization(dto: CreateOrganizationDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context)) throw new ForbiddenException('只有超级管理员可以创建组织');
    if (dto.parentId) await this.prisma.organization.findUniqueOrThrow({ where: { id: dto.parentId } }).catch(() => { throw new NotFoundException('上级组织不存在'); });
    const exists = await this.prisma.organization.findUnique({ where: { code: dto.code } });
    if (exists) throw new ConflictException('组织编码已存在');
    return this.prisma.organization.create({ data: { code: dto.code, name: dto.name, type: dto.type, parentId: dto.parentId } });
  }

  async updateOrganization(id: string, dto: UpdateOrganizationDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context)) throw new ForbiddenException('只有超级管理员可以修改组织');
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('组织不存在');
    if (dto.parentId) {
      if (dto.parentId === id) throw new BadRequestException('上级组织不能是自己');
      await this.prisma.organization.findUniqueOrThrow({ where: { id: dto.parentId } }).catch(() => { throw new NotFoundException('上级组织不存在'); });
    }
    return this.prisma.organization.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });
  }

  async assignOrganization(dto: { userId: string; organizationId: string }, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context)) throw new ForbiddenException('只有超级管理员可以分配组织');
    const [user, organization] = await Promise.all([this.prisma.user.findUnique({ where: { id: dto.userId } }), this.prisma.organization.findUnique({ where: { id: dto.organizationId } })]);
    if (!user) throw new NotFoundException('用户不存在');
    if (!organization) throw new NotFoundException('组织不存在');
    return this.prisma.userOrganization.upsert({ where: { userId_organizationId: dto }, update: {}, create: dto });
  }

  async listAccounts(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const rows = await this.prisma.account.findMany({ where: { organizationId: ids ? { in: ids } : undefined, status: query.status }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({ ...row, openingBalance: moneyToString(row.openingBalance), currentBalance: moneyToString(row.currentBalance) }));
  }

  async createAccount(dto: CreateAccountDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有创建资金账户的权限');
    const organizationId = dto.organizationId ?? (await this.scope.resolveOrganizationId(context));
    await this.scope.assertOrganizationAccess(organizationId, context);
    const openingBalance = money(dto.openingBalance);
    return this.prisma.account.create({ data: { name: dto.name, accountCode: dto.accountCode, accountType: dto.accountType, accountCategory: dto.accountCategory ?? 'PRIVATE', bankCardNo: dto.bankCardNo ?? null, organizationId, openingBalance, currentBalance: openingBalance, legacyBalanceSide: null } }).then((row) => ({ ...row, openingBalance: moneyToString(row.openingBalance), currentBalance: moneyToString(row.currentBalance) }));
  }

  async updateAccount(id: string, dto: UpdateAccountDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有编辑资金账户的权限');
    const account = await this.prisma.account.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('资金账户不存在');
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.accountCategory !== undefined) data.accountCategory = dto.accountCategory;
    if (dto.bankCardNo !== undefined) data.bankCardNo = dto.bankCardNo;
    if (dto.status !== undefined) data.status = dto.status as any;
    if (Object.keys(data).length === 0) return { ...account, openingBalance: moneyToString(account.openingBalance), currentBalance: moneyToString(account.currentBalance) };
    const row = await this.prisma.account.update({ where: { id }, data });
    return { ...row, openingBalance: moneyToString(row.openingBalance), currentBalance: moneyToString(row.currentBalance) };
  }

  async deleteAccount(id: string, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有删除资金账户的权限');
    const account = await this.prisma.account.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('资金账户不存在');
    const [txs, bankTxs, receives, postings] = await Promise.all([
      this.prisma.transaction.count({ where: { accountId: id } }),
      this.prisma.bankTransaction.count({ where: { accountId: id } }),
      this.prisma.receiveRecord.count({ where: { accountId: id } }),
      this.prisma.paymentPostingApply.count({ where: { OR: [{ payerAccountId: id }, { payeeAccountId: id }] } }),
    ]);
    if (txs > 0 || bankTxs > 0 || receives > 0 || postings > 0) {
      const row = await this.prisma.account.update({ where: { id }, data: { status: 'CANCELLED' as any } });
      return { ...row, deleted: false, reason: '账户存在历史关联记录，已注销而非物理删除', openingBalance: moneyToString(row.openingBalance), currentBalance: moneyToString(row.currentBalance) };
    }
    await this.prisma.account.delete({ where: { id } });
    return { deleted: true };
  }

  async listCustomers(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const where: any = { agentId: ids ? { in: ids } : undefined, ...(await this.scope.customerScopeWhere(context)) };
    if (query.keyword) {
      where.OR = [{ name: { contains: query.keyword } }, { customerCode: { contains: query.keyword } }];
    }
    return this.prisma.customer.findMany({ where, include: { department: { select: { id: true, name: true } }, owner: { select: { id: true, displayName: true } } }, orderBy: { createdAt: 'desc' } });
  }

  async createCustomer(dto: CreateCustomerDto, context: AccessContext) {
    const agentId: string = dto.agentId ?? (await this.scope.resolveOrganizationId(context));
    await this.scope.assertOrganizationAccess(agentId, context);
    if (dto.ownerId) {
      const owner = await this.prisma.user.findUnique({ where: { id: dto.ownerId }, select: { id: true } });
      if (!owner) throw new BadRequestException('负责人不存在');
    }
    if (dto.departmentId) {
      const department = await this.prisma.department.findUnique({ where: { id: dto.departmentId }, select: { id: true } });
      if (!department) throw new BadRequestException('归属部门不存在');
    }
    const customer = await this.prisma.customer.create({ data: { customerCode: dto.customerCode, name: dto.name, fullName: dto.fullName, salesPerson: dto.salesPerson?.trim() || null, contact: dto.contact, phone: dto.phone, departmentId: dto.departmentId, ownerId: dto.ownerId ?? context.sub, agentId, remark: dto.remark } });
    // 创建客户后自动创建默认财务V钱包（如果不存在）
    if (agentId) {
      try {
        const existing = await this.prisma.customerWallet.findUnique({ where: { customerId_walletType: { customerId: customer.id, walletType: 'FINANCE_V' } } });
        if (!existing) {
          await this.prisma.customerWallet.create({ data: { customerId: customer.id, organizationId: agentId, walletName: `${customer.name}财务V钱包`, walletType: 'FINANCE_V', unit: 'CNY' } });
        }
      } catch { /* 自动创建钱包失败不影响客户创建 */ }
    }
    return customer;
  }


  async updateCustomer(customerId: string, dto: UpdateCustomerDto, context: AccessContext) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true, agentId: true },
    });
    if (!customer) throw new NotFoundException('客户不存在');
    if (customer.agentId) await this.scope.assertOrganizationAccess(customer.agentId, context);

    const customerScope = await this.scope.customerScopeWhere(context);
    if (Object.keys(customerScope).length > 0) {
      const visible = await this.prisma.customer.findFirst({
        where: { id: customerId, ...customerScope },
        select: { id: true },
      });
      if (!visible) throw new ForbiddenException('无权修改该客户');
    }

    if (dto.ownerId) {
      const owner = await this.prisma.user.findUnique({ where: { id: dto.ownerId }, select: { id: true } });
      if (!owner) throw new BadRequestException('负责人不存在');
    }
    if (dto.departmentId) {
      const department = await this.prisma.department.findUnique({ where: { id: dto.departmentId }, select: { id: true } });
      if (!department) throw new BadRequestException('归属部门不存在');
    }

    return this.prisma.customer.update({
      where: { id: customerId },
      data: {
        name: dto.name,
        fullName: dto.fullName,
        contact: dto.contact,
        phone: dto.phone,
        departmentId: dto.departmentId,
        ownerId: dto.ownerId,
        salesPerson: dto.salesPerson?.trim() || (dto.salesPerson === '' ? null : undefined),
        remark: dto.remark,
      },
      include: { department: { select: { id: true, name: true } }, owner: { select: { id: true, displayName: true } } },
    });
  }

  async updateCustomerSalesPerson(customerId: string, dto: UpdateCustomerSalesPersonDto, context: AccessContext) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, agentId: true } });
    if (!customer) throw new NotFoundException('客户不存在');
    if (customer.agentId) await this.scope.assertOrganizationAccess(customer.agentId, context);
    return this.prisma.customer.update({ where: { id: customerId }, data: { salesPerson: dto.salesPerson?.trim() || null } });
  }

  async listSuppliers(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    return this.prisma.supplier.findMany({ where: { organizationId: ids ? { in: ids } : undefined, status: query.assetStatus, name: query.keyword ? { contains: query.keyword } : undefined }, orderBy: { createdAt: 'desc' } });
  }

  async createSupplier(dto: CreateSupplierDto, context: AccessContext) {
    const organizationId = dto.organizationId ?? (await this.scope.resolveOrganizationId(context));
    await this.scope.assertOrganizationAccess(organizationId, context);
    return this.prisma.supplier.create({ data: { ...dto, organizationId } });
  }

  async listSupplierAccounts(supplierId: string, context: AccessContext) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId }, select: { organizationId: true } });
    if (!supplier) throw new NotFoundException('供应商不存在');
    if (supplier.organizationId) await this.scope.assertOrganizationAccess(supplier.organizationId, context);
    const rows = await this.prisma.supplierAccount.findMany({ where: { supplierId }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({ ...row, currentBalance: moneyToString(row.currentBalance) }));
  }

  async createSupplierAccount(supplierId: string, dto: CreateSupplierAccountDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有维护一级代理商资金账户的权限');
    const supplier = await this.prisma.supplier.findUnique({ where: { id: supplierId }, select: { organizationId: true, status: true } });
    if (!supplier) throw new NotFoundException('供应商不存在');
    if (supplier.status !== 'ACTIVE') throw new BadRequestException('供应商已停用，不能创建资金账户');
    if (supplier.organizationId) await this.scope.assertOrganizationAccess(supplier.organizationId, context);
    if (![AccountUnit.CNY, AccountUnit.ACCOUNT_CREDIT].includes(dto.currency)) throw new BadRequestException('一级代理账户单位只支持 CNY 或 ACCOUNT_CREDIT');
    const row = await this.prisma.supplierAccount.create({ data: { supplierId, accountName: dto.accountName, accountType: dto.accountType, currency: dto.currency, currentBalance: zero(), status: AccountStatus.ACTIVE } });
    return { ...row, currentBalance: moneyToString(row.currentBalance) };
  }

  async listAdSubjects(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    return this.prisma.adSubject.findMany({ where: { organizationId: ids ? { in: ids } : undefined, status: query.assetStatus }, orderBy: { createdAt: 'desc' } });
  }

  async createAdSubject(dto: CreateAdSubjectDto, context: AccessContext) {
    if (dto.organizationId) await this.scope.assertOrganizationAccess(dto.organizationId, context);
    return this.prisma.adSubject.create({ data: dto });
  }

  async listAdAccounts(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    return this.prisma.adAccount.findMany({ where: { status: query.assetStatus, subject: { organizationId: ids ? { in: ids } : undefined } }, include: { subject: true, customer: true }, orderBy: { createdAt: 'desc' } });
  }

  /**
   * 把客户在「推广账户」里维护的账户同步成广告主体 / 广告账户，
   * 供返点政策的「主体维度」「账户维度」直接选择，避免重复录入。
   * 主体按端口（channel）归并，没有端口时归到该客户的默认主体。
   */
  async syncAdAssetsFromPromotionAccounts(customerId: string, context: AccessContext) {
    const customer = await this.prisma.customer.findUnique({ where: { id: customerId }, select: { id: true, name: true, agentId: true } });
    if (!customer) throw new NotFoundException('客户不存在');
    if (customer.agentId) await this.scope.assertOrganizationAccess(customer.agentId, context);

    const promotionAccounts = await this.prisma.promotionAccount.findMany({ where: { customerId } });
    if (promotionAccounts.length === 0) return { total: 0, createdSubjects: 0, createdAccounts: 0 };

    const mapPlatform = (value: string | null): SupplierPlatform => {
      const v = (value || '').toUpperCase();
      if (v.includes('DOUYIN') || v.includes('抖音') || v.includes('巨量')) return SupplierPlatform.DOUYIN;
      if (v.includes('KUAISHOU') || v.includes('快手')) return SupplierPlatform.KUAISHOU;
      if (v.includes('XIAOHONGSHU') || v.includes('小红书')) return SupplierPlatform.XIAOHONGSHU;
      if (v.includes('TENCENT') || v.includes('腾讯') || v.includes('WECHAT') || v.includes('微信')) return SupplierPlatform.TENCENT;
      return SupplierPlatform.OTHER;
    };

    let createdSubjects = 0;
    let createdAccounts = 0;
    for (const account of promotionAccounts) {
      const platform = mapPlatform(account.platform);
      const subjectCode = account.channelId ? `CH:${account.channelId}` : `CU:${customerId}`;
      const subjectName = account.channelName || `${customer.name}·默认主体`;
      let subject = await this.prisma.adSubject.findUnique({ where: { platform_subjectCode: { platform, subjectCode } } });
      if (!subject) {
        subject = await this.prisma.adSubject.create({
          data: { subjectCode, name: subjectName, platform, organizationId: account.organizationId, status: 'ACTIVE' },
        });
        createdSubjects += 1;
      }
      const externalId = account.platformAccountId || account.id;
      const exists = await this.prisma.adAccount.findUnique({ where: { platform_externalId: { platform, externalId } } });
      if (!exists) {
        await this.prisma.adAccount.create({
          data: { externalId, name: account.accountName, platform, subjectId: subject.id, customerId, status: 'ACTIVE' },
        });
        createdAccounts += 1;
      } else if (!exists.customerId) {
        await this.prisma.adAccount.update({ where: { id: exists.id }, data: { customerId } });
      }
    }
    return { total: promotionAccounts.length, createdSubjects, createdAccounts };
  }

  async createAdAccount(dto: CreateAdAccountDto, context: AccessContext) {
    const subject = await this.prisma.adSubject.findUnique({ where: { id: dto.subjectId }, select: { organizationId: true } });
    if (!subject) throw new NotFoundException('广告主体不存在');
    if (subject.organizationId) await this.scope.assertOrganizationAccess(subject.organizationId, context);
    return this.prisma.adAccount.create({ data: dto });
  }

  async createCustomerPolicy(dto: CreateCustomerPolicyDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有维护客户返点政策的权限');
    this.assertPolicyScope('客户', dto.customerId, dto.adSubjectId, dto.adAccountId);
    const rate = money(dto.rate);
    this.validateRate(rate);
    const effectiveFrom = new Date(dto.effectiveFrom); const effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
    this.assertDateRange(effectiveFrom, effectiveTo);
    await this.assertCustomerPolicyConflict(dto, effectiveFrom, effectiveTo);
    const existingVersion = await this.prisma.customerRebatePolicy.findFirst({ orderBy: { createdAt: 'desc' }, select: { id: true } });
    const version = existingVersion ? 1 : 1;
    return this.prisma.customerRebatePolicy.create({ data: { name: dto.name, customerId: dto.customerId, adSubjectId: dto.adSubjectId, adAccountId: dto.adAccountId, versions: { create: { version, rebateType: dto.rebateType, calculationMode: dto.calculationMode, rate, effectiveFrom, effectiveTo } } }, include: { versions: true } });
  }

  async createSupplierPolicy(dto: CreateSupplierPolicyDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !context.roles.includes('FINANCE')) throw new ForbiddenException('没有维护供应商返点政策的权限');
    this.assertPolicyScope('供应商', dto.supplierId, dto.adSubjectId, dto.adAccountId);
    if (dto.adAccountId && !dto.adSubjectId) {
      const account = await this.prisma.adAccount.findUnique({ where: { id: dto.adAccountId }, select: { subjectId: true, platform: true } });
      if (!account) throw new NotFoundException('广告账户不存在');
      dto.adSubjectId = account.subjectId;
    }
    const rate = money(dto.rate); this.validateRate(rate);
    const effectiveFrom = new Date(dto.effectiveFrom); const effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
    this.assertDateRange(effectiveFrom, effectiveTo);
    await this.assertSupplierPolicyConflict(dto, effectiveFrom, effectiveTo);
    return this.prisma.supplierRebatePolicy.create({ data: { name: dto.name, supplierId: dto.supplierId, platform: dto.platform, adSubjectId: dto.adSubjectId, adAccountId: dto.adAccountId, versions: { create: { version: 1, rebateType: dto.rebateType, calculationMode: dto.calculationMode, rate, settlementType: dto.settlementType, effectiveFrom, effectiveTo } } }, include: { versions: true } });
  }

  async listCustomerPolicies(context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const rows = await this.prisma.customerRebatePolicy.findMany({ where: ids ? { OR: [{ customer: { agentId: { in: ids } } }, { adSubject: { organizationId: { in: ids } } }] } : undefined, include: { versions: true, customer: true, adSubject: true, adAccount: true }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({ ...row, versions: row.versions.map((version) => ({ ...version, rate: version.rate.toFixed(4) })) }));
  }

  async listSupplierPolicies(context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const rows = await this.prisma.supplierRebatePolicy.findMany({ where: ids ? { OR: [{ supplier: { organizationId: { in: ids } } }, { adSubject: { organizationId: { in: ids } } }] } : undefined, include: { versions: true, supplier: true, adSubject: true, adAccount: true }, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({ ...row, versions: row.versions.map((version) => ({ ...version, rate: version.rate.toFixed(4) })) }));
  }

  async listSettlements(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.settlement.findMany({ where: { organizationId: ids ? { in: ids } : undefined, status: query.settlementStatus }, include: { items: true }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.settlement.count({ where: { organizationId: ids ? { in: ids } : undefined, status: query.settlementStatus } }),
    ]);
    return { items: items.map((item) => this.settlementView(item)), total, page: query.page, pageSize: query.pageSize };
  }

  async createSettlement(dto: CreateSettlementDto, context: AccessContext) {
    if (!this.scope.canFinance(context)) throw new ForbiddenException('没有创建结算单的权限');
    await this.scope.assertOrganizationAccess(dto.organizationId, context);
    const start = new Date(dto.periodStart); const end = new Date(dto.periodEnd);
    if (!(start < end)) throw new BadRequestException('结算期间必须满足开始时间早于结束时间');
    const orders = await this.prisma.purchaseOrder.findMany({ where: { id: { in: dto.orderIds }, organizationId: dto.organizationId, status: { in: [PurchaseOrderStatus.APPROVED, PurchaseOrderStatus.COMPLETED] } } });
    if (orders.length !== dto.orderIds.length) throw new BadRequestException('存在不可结算或不属于当前组织的采购单');
    if (orders.some((order) => !order.supplierBaseAmount || !order.supplierPaymentAmount || !order.supplierRebateAmount)) throw new BadRequestException('存在尚未完成供应商结算计算的采购单，不能创建结算单');
    const totalAmount = orders.reduce((sum, item) => sum.add(item.supplierBaseAmount as Prisma.Decimal), zero());
    const totalRebate = orders.reduce((sum, item) => sum.add(item.supplierRebateAmount as Prisma.Decimal), zero());
    const payableAmount = orders.reduce((sum, item) => sum.add(item.supplierPaymentAmount as Prisma.Decimal), zero());
    const settlement = await this.prisma.$transaction(async (tx) => tx.settlement.create({ data: { settlementNo: this.generateNo('ST'), organizationId: dto.organizationId, periodStart: start, periodEnd: end, totalAmount, totalRebate, payableAmount, createdBy: context.sub, items: { create: orders.map((order) => ({ orderId: order.id, amount: order.supplierBaseAmount as Prisma.Decimal, paymentAmount: order.supplierPaymentAmount as Prisma.Decimal, rebateAmount: order.supplierRebateAmount as Prisma.Decimal, payableAmount: order.supplierPaymentAmount as Prisma.Decimal })) } }, include: { items: true } }));
    return this.settlementView(settlement);
  }

  async confirmSettlement(id: string, context: AccessContext) {
    if (!this.scope.canFinance(context)) throw new ForbiddenException('没有确认结算单的权限');
    const item = await this.prisma.settlement.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('结算单不存在');
    if (item.status !== SettlementStatus.DRAFT) throw new ConflictException('当前结算单状态不允许确认');
    await this.scope.assertOrganizationAccess(item.organizationId, context);
    return this.prisma.settlement.update({ where: { id }, data: { status: SettlementStatus.CONFIRMED, confirmedBy: context.sub, confirmedAt: new Date() }, include: { items: true } }).then((row) => this.settlementView(row));
  }

  async previewReconciliation(dto: ReconciliationQueryDto, context: AccessContext) {
    await this.scope.assertAccountAccess(dto.accountId, context);
    const { start, end } = this.period(dto.periodStart, dto.periodEnd);
    const account = await this.prisma.account.findUnique({ where: { id: dto.accountId }, select: { id: true, openingBalance: true, currentBalance: true } });
    if (!account) throw new NotFoundException('资金账户不存在');
    const before = await this.prisma.transaction.aggregate({ where: { accountId: dto.accountId, occurredAt: { lt: start } }, _sum: { changeAmount: true } });
    const rows = await this.prisma.transaction.findMany({ where: { accountId: dto.accountId, occurredAt: { gte: start, lt: end } }, select: { businessType: true, changeAmount: true } });
    const opening = account.openingBalance.add(before._sum.changeAmount ?? zero());
    const totals = this.reconciliationTotals(rows);
    const system = opening.add(rows.reduce((sum, row) => sum.add(row.changeAmount), zero()));
    const actual = dto.actualClosingBalance === undefined ? null : money(dto.actualClosingBalance);
    const difference = actual === null ? null : actual.sub(system);
    return { accountId: account.id, periodStart: start, periodEnd: end, openingBalance: moneyToString(opening), ...totals, systemClosingBalance: moneyToString(system), actualClosingBalance: actual === null ? null : moneyToString(actual), difference: difference === null ? null : moneyToString(difference), consistent: difference?.isZero() ?? null };
  }

  async createReconciliation(dto: ReconciliationQueryDto, context: AccessContext) {
    if (!this.scope.canFinance(context)) throw new ForbiddenException('没有创建对账单的权限');
    const preview = await this.previewReconciliation(dto, context);
    return this.prisma.reconciliation.create({ data: { accountId: dto.accountId, periodStart: preview.periodStart, periodEnd: preview.periodEnd, openingBalance: money(preview.openingBalance), totalReceipt: money(preview.totalReceipt), totalRebate: money(preview.totalRebate), totalExpense: money(preview.totalExpense), totalRefund: money(preview.totalRefund), totalAdjustment: money(preview.totalAdjustment), systemClosingBalance: money(preview.systemClosingBalance), actualClosingBalance: preview.actualClosingBalance ? money(preview.actualClosingBalance) : null, difference: preview.difference ? money(preview.difference) : null, status: preview.consistent === false ? ReconciliationStatus.HAS_DIFFERENCE : ReconciliationStatus.DRAFT, createdBy: context.sub } });
  }

  async listReconciliations(query: ListQueryDto, context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const where = { account: { organizationId: ids ? { in: ids } : undefined }, status: query.reconciliationStatus };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.reconciliation.findMany({ where, include: { account: { select: { id: true, name: true, accountCode: true } } }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
      this.prisma.reconciliation.count({ where }),
    ]);
    return { items: items.map((item) => ({ ...item, openingBalance: moneyToString(item.openingBalance), totalReceipt: moneyToString(item.totalReceipt), totalRebate: moneyToString(item.totalRebate), totalExpense: moneyToString(item.totalExpense), totalRefund: moneyToString(item.totalRefund), totalAdjustment: moneyToString(item.totalAdjustment), systemClosingBalance: moneyToString(item.systemClosingBalance), actualClosingBalance: item.actualClosingBalance ? moneyToString(item.actualClosingBalance) : null, difference: item.difference ? moneyToString(item.difference) : null })), total, page: query.page, pageSize: query.pageSize };
  }

  async completeReconciliation(id: string, context: AccessContext) {
    if (!this.scope.canFinance(context)) throw new ForbiddenException('没有完成对账的权限');
    const row = await this.prisma.reconciliation.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('对账单不存在');
    if (row.accountId) await this.scope.assertAccountAccess(row.accountId, context);
    if (row.difference === null || !row.difference.isZero()) throw new BadRequestException('对账存在差异，不能完成');
    return this.prisma.reconciliation.update({ where: { id }, data: { status: ReconciliationStatus.COMPLETED, completedBy: context.sub, completedAt: new Date() } });
  }

  async dashboard(context: AccessContext) {
    const ids = await this.scope.getOrganizationIds(context);
    const orgWhere = ids ? { in: ids } : undefined;
    const customerWhere = ids ? { agentId: { in: ids } } : undefined;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(todayStart);
    monthStart.setDate(monthStart.getDate() - 30);
    const rechargeWhere = {
      businessType: PromotionTransactionBusinessType.CUSTOMER_CREDIT,
      occurredAt: { gte: todayStart },
      promotionAccount: { organizationId: orgWhere },
    };
    const profitOf = (row: { changeAmount: Prisma.Decimal; customerRebate: Prisma.Decimal | null; costRebate: Prisma.Decimal | null }) => {
      const amount = toMoney(row.changeAmount, '充值金额');
      const customerRate = toMoney(row.customerRebate ?? new Prisma.Decimal(0), '客户返点').div(100);
      const costRate = toMoney(row.costRebate ?? new Prisma.Decimal(0), '成本返点').div(100);
      const customerFactor = Prisma.Decimal.add(1, customerRate);
      const costFactor = Prisma.Decimal.add(1, costRate);
      const customerPaid = (customerRate.lt(0) ? amount.mul(customerFactor) : amount.div(customerFactor)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const costPaid = (costRate.lt(0) ? amount.mul(costFactor) : amount.div(costFactor)).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      return customerPaid.sub(costPaid);
    };
    const [todayRechargeAgg, todayRows, walletAgg, pendingRecharges, recentRows] = await Promise.all([
      this.prisma.promotionTransaction.aggregate({ where: rechargeWhere, _sum: { changeAmount: true } }),
      this.prisma.promotionTransaction.findMany({ where: rechargeWhere, select: { changeAmount: true, customerRebate: true, costRebate: true } }),
      this.prisma.customerWallet.aggregate({ where: { customer: customerWhere }, _sum: { cashBalance: true } }),
      this.prisma.rechargeRequest.count({ where: { status: RechargeRequestStatus.PENDING, customer: customerWhere } }),
      this.prisma.promotionTransaction.findMany({
        where: { businessType: PromotionTransactionBusinessType.CUSTOMER_CREDIT, occurredAt: { gte: monthStart }, promotionAccount: { organizationId: orgWhere } },
        orderBy: { occurredAt: 'desc' },
        take: 200,
        include: { promotionAccount: { select: { accountName: true, customer: { select: { name: true } } } } },
      }),
    ]);
    const todayProfit = todayRows.reduce((sum, row) => sum.add(profitOf(row)), zero());
    const rechargeOverview = recentRows.map((row) => ({
      id: row.id,
      transactionNo: row.transactionNo,
      accountName: row.promotionAccount?.accountName || '',
      customerName: row.promotionAccount?.customer?.name || '',
      amount: moneyToString(row.changeAmount),
      remitAmount: moneyToString(row.remitAmount ?? 0),
      customerRebate: moneyToString(row.customerRebate ?? new Prisma.Decimal(0)),
      costRebate: moneyToString(row.costRebate ?? new Prisma.Decimal(0)),
      profit: moneyToString(profitOf(row)),
      occurredAt: row.occurredAt,
    }));
    return {
      accountBalance: moneyToString(todayRechargeAgg._sum.changeAmount ?? zero()),
      accountCount: moneyToString(walletAgg._sum.cashBalance ?? zero()),
      pendingRebates: moneyToString(todayProfit),
      pendingOrders: pendingRecharges,
      pendingSettlements: 0,
      rechargeOverview,
    };
  }

  async auditLogs(query: ListQueryDto, context: AccessContext) {
    if (!this.scope.isSuperAdmin(context) && !this.scope.canFinance(context)) throw new ForbiddenException('没有查看审计日志的权限');
    const [items, total] = await this.prisma.$transaction([this.prisma.auditLog.findMany({ include: { operator: { select: { id: true, displayName: true } } }, orderBy: { createdAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }), this.prisma.auditLog.count()]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  private assertPolicyScope(label: string, ...values: Array<string | undefined>): void {
    if (values.filter(Boolean).length !== 1) throw new BadRequestException(`${label}政策必须且只能配置一个命中范围`);
  }

  private assertDateRange(start: Date, end: Date | null): void {
    if (Number.isNaN(start.getTime()) || (end && Number.isNaN(end.getTime())) || (end && end <= start)) throw new BadRequestException('政策有效期不正确，必须满足开始时间早于结束时间');
  }

  private validateRate(rate: Prisma.Decimal): void {
    if (rate.lte(-100) || rate.gte(100)) throw new BadRequestException('返点比例必须大于 -100% 且小于 100%');
  }

  private async assertCustomerPolicyConflict(dto: CreateCustomerPolicyDto, start: Date, end: Date | null): Promise<void> {
    const rows = await this.prisma.customerRebatePolicy.findMany({ where: { customerId: dto.customerId, adSubjectId: dto.adSubjectId, adAccountId: dto.adAccountId, status: RebateRuleStatus.ACTIVE }, include: { versions: { where: { status: RebateRuleStatus.ACTIVE } } } });
    if (rows.some((row) => row.versions.some((version) => version.effectiveFrom < (end ?? new Date('9999-12-31')) && (!version.effectiveTo || version.effectiveTo > start)))) throw new ConflictException('同一客户政策范围内存在重叠的有效政策');
  }

  private async assertSupplierPolicyConflict(dto: CreateSupplierPolicyDto, start: Date, end: Date | null): Promise<void> {
    const rows = await this.prisma.supplierRebatePolicy.findMany({ where: { supplierId: dto.supplierId, platform: dto.platform, adSubjectId: dto.adSubjectId, adAccountId: dto.adAccountId, status: RebateRuleStatus.ACTIVE }, include: { versions: { where: { status: RebateRuleStatus.ACTIVE } } } });
    if (rows.some((row) => row.versions.some((version) => version.effectiveFrom < (end ?? new Date('9999-12-31')) && (!version.effectiveTo || version.effectiveTo > start)))) throw new ConflictException('同一供应商政策范围内存在重叠的有效政策');
  }

  private reconciliationTotals(rows: Array<{ businessType: TransactionBusinessType; changeAmount: Prisma.Decimal }>) {
    const sum = (type: TransactionBusinessType, positive = false) => rows.filter((row) => row.businessType === type).reduce((total, row) => total.add(positive ? row.changeAmount.abs() : row.changeAmount), zero());
    return { totalReceipt: moneyToString(sum(TransactionBusinessType.RECEIPT, true).add(sum(TransactionBusinessType.RECHARGE, true))), totalRebate: moneyToString(sum(TransactionBusinessType.REBATE, true)), totalExpense: moneyToString(sum(TransactionBusinessType.DEDUCTION, true)), totalRefund: moneyToString(sum(TransactionBusinessType.REFUND, true)), totalAdjustment: moneyToString(sum(TransactionBusinessType.ADJUSTMENT)) };
  }
  private period(startValue: string, endValue: string) { const start = new Date(startValue); const end = new Date(endValue); if (!(start < end)) throw new BadRequestException('时间区间必须满足开始时间早于结束时间'); return { start, end }; }
  private generateNo(prefix: string) { return `${prefix}${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)}${Math.random().toString(36).slice(2, 8).toUpperCase()}`; }
  private settlementView(row: any) { return { ...row, totalAmount: row.totalAmount ? moneyToString(row.totalAmount) : undefined, totalRebate: row.totalRebate ? moneyToString(row.totalRebate) : undefined, payableAmount: row.payableAmount ? moneyToString(row.payableAmount) : undefined }; }
}
