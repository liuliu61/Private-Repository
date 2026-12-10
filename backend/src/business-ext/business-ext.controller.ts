import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentAccountService } from './payment-account.service';
import { ServiceFeeConfigService } from './service-fee-config.service';
import { PolicyChangeRequestService } from './policy-change.service';
import { ReceiveRefundService } from './receive-refund.service';
import { ExportService } from '../common/export.service';
import {
  CreatePaymentAccountDto,
  UpdatePaymentAccountDto,
  ServiceFeeConfigDto,
  CreatePolicyChangeRequestDto,
  ApprovePolicyChangeDto,
  CreateReceiveRefundDto,
  ApproveReceiveRefundDto,
} from './business-ext.dto';

// 打款账户
@UseGuards(JwtAuthGuard)
@Controller('customer-payment-accounts')
export class PaymentAccountController {
  constructor(private readonly service: PaymentAccountService, private readonly exportService: ExportService) {}

  @Get()
  findAll(@Query('customerId') customerId?: string, @Req() req?: any) {
    return this.service.findAll(customerId, req?.user);
  }

  @Get('match')
  matchByAccountNumber(@Query('accountNumber') accountNumber: string) {
    return this.service.findByAccountNumber(accountNumber);
  }

  @Get('export')
  @UseGuards(JwtAuthGuard)
  async export(@Req() req: any, @Res() res: Response) {
    const buffer = await this.exportService.exportPaymentAccounts(req.user);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=customer-payment-accounts.xlsx');
    res.send(buffer);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePaymentAccountDto) {
    return this.service.create(dto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePaymentAccountDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}

// 服务费配置
@UseGuards(JwtAuthGuard)
@Controller('service-fee-configs')
export class ServiceFeeConfigController {
  constructor(private readonly service: ServiceFeeConfigService) {}

  @Get()
  findAll(@Query('customerId') customerId?: string, @Req() req?: any) {
    return this.service.findAll(customerId, req?.user);
  }

  @Get('customer/:customerId')
  findByCustomer(@Param('customerId') customerId: string) {
    return this.service.findByCustomer(customerId);
  }

  @Post()
  upsert(@Body() dto: ServiceFeeConfigDto) {
    return this.service.upsert(dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}

// 政策变更申请
@UseGuards(JwtAuthGuard)
@Controller('policy-change-requests')
export class PolicyChangeRequestController {
  constructor(private readonly service: PolicyChangeRequestService) {}

  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('customerId') customerId?: string,
    @Query('status') status?: string,
    @Req() req?: any,
  ) {
    return this.service.findAll(parseInt(page || '1'), parseInt(pageSize || '20'), customerId, status, req?.user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreatePolicyChangeRequestDto, @Req() req: any) {
    return this.service.create(dto, req.user?.userId || req.user?.id || req.user?.sub);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @Body() dto: ApprovePolicyChangeDto, @Req() req: any) {
    return this.service.approve(id, req.user?.userId || req.user?.id || req.user?.sub, dto);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() body: { reason: string }, @Req() req: any) {
    return this.service.reject(id, req.user?.userId || req.user?.id || req.user?.sub, body.reason);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}

// 收款单退款
@UseGuards(JwtAuthGuard)
@Controller('receive-refunds')
export class ReceiveRefundController {
  constructor(private readonly service: ReceiveRefundService) {}

  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('customerId') customerId?: string,
    @Query('status') status?: string,
    @Query('receiveRecordId') receiveRecordId?: string,
    @Req() req?: any,
  ) {
    return this.service.findAll(
      parseInt(page || '1'),
      parseInt(pageSize || '20'),
      customerId,
      status,
      receiveRecordId,
      req?.user,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateReceiveRefundDto, @Req() req: any) {
    return this.service.create(dto, req.user?.userId || req.user?.id || req.user?.sub);
  }

  @Post(':id/approve')
  approve(@Param('id') id: string, @Body() dto: ApproveReceiveRefundDto, @Req() req: any) {
    return this.service.approve(id, req.user?.userId || req.user?.id || req.user?.sub, dto);
  }

  @Post(':id/reject')
  reject(@Param('id') id: string, @Body() body: { reason: string }, @Req() req: any) {
    return this.service.reject(id, req.user?.userId || req.user?.id || req.user?.sub, body.reason);
  }

  @Post(':id/execute')
  execute(@Param('id') id: string, @Req() req: any) {
    return this.service.execute(id, req.user?.userId || req.user?.id || req.user?.sub);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
