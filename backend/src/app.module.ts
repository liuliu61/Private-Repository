import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { CashflowModule } from './cashflow/cashflow.module';
import { RebateModule } from './rebate/rebate.module';
import { CommonModule } from './common/common.module';
import { BusinessModule } from './business/business.module';
import { PaymentPostingModule } from './payment-posting/payment-posting.module';
import { ServiceOrderModule } from './service-order/service-order.module';
import { ConsumptionModule } from './consumption/consumption.module';
import { TableConfigModule } from './table-config/table-config.module';
import { ChannelModule } from './channel/channel.module';
import { SystemModule } from './system/system.module';
import { BusinessExtModule } from './business-ext/business-ext.module';
import { NotificationModule } from './notification/notification.module';
import { PortalModule } from './portal/portal.module';
import { AppController } from './app.controller';
import { AccessScopeService } from './common/access-scope.service';
import { OrganizationContextInterceptor } from './common/organization-context.interceptor';
import { OperationLogInterceptor } from './common/operation-log.interceptor';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, CommonModule, AuthModule, CashflowModule, RebateModule, BusinessModule, PaymentPostingModule, ServiceOrderModule, ConsumptionModule, TableConfigModule, ChannelModule, SystemModule, BusinessExtModule, NotificationModule, PortalModule],
  controllers: [AppController],
  providers: [
    AccessScopeService,
    { provide: APP_INTERCEPTOR, useClass: OrganizationContextInterceptor },
    { provide: APP_INTERCEPTOR, useClass: OperationLogInterceptor },
  ],
})
export class AppModule {}
