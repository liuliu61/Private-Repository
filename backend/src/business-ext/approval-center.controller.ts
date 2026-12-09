import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApprovalCenterService } from './approval-center.service';

@UseGuards(JwtAuthGuard)
@Controller('approvals')
export class ApprovalCenterController {
  constructor(private readonly service: ApprovalCenterService) {}

  @Get('pending')
  pending(@Req() req: any) {
    return this.service.pending(req.user);
  }
}
