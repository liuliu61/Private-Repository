import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { CommonModule } from '../common/common.module';
import { CustomerContractService } from './customer-contract.service';
import { CustomerContractController } from './customer-contract.controller';
import { PaymentAccountService } from './payment-account.service';
import { PaymentAccountController } from './business-ext.controller';
import { ServiceFeeConfigService } from './service-fee-config.service';
import { ServiceFeeConfigController } from './business-ext.controller';
import { PolicyChangeRequestService } from './policy-change.service';
import { PolicyChangeRequestController } from './business-ext.controller';
import { ReceiveRefundService } from './receive-refund.service';
import { ReceiveRefundController } from './business-ext.controller';
import { ApprovalCenterService } from './approval-center.service';
import { ApprovalCenterController } from './approval-center.controller';

@Module({
  imports: [NotificationModule, CommonModule],
  controllers: [
    CustomerContractController,
    PaymentAccountController,
    ServiceFeeConfigController,
    PolicyChangeRequestController,
    ReceiveRefundController,
    ApprovalCenterController,
  ],
  providers: [
    CustomerContractService,
    PaymentAccountService,
    ServiceFeeConfigService,
    PolicyChangeRequestService,
    ReceiveRefundService,
    ApprovalCenterService,
  ],
  exports: [
    CustomerContractService,
    PaymentAccountService,
    ServiceFeeConfigService,
    PolicyChangeRequestService,
    ReceiveRefundService,
    ApprovalCenterService,
  ],
})
export class BusinessExtModule {}
