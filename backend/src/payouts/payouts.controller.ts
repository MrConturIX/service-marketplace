import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PayoutMethod, PayoutStatus } from '@prisma/client';

import { PayoutsService } from './payouts.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('payouts')
@ApiBearerAuth()
@Controller('payouts')
export class PayoutsController {
  constructor(private payouts: PayoutsService) {}

  @Roles('EXECUTOR')
  @Post()
  request(
    @CurrentUser('id') userId: string,
    @Body() body: { amountCents: number; method: PayoutMethod; destination: object },
  ) {
    return this.payouts.request(userId, body.amountCents, body.method, body.destination);
  }

  @Roles('EXECUTOR')
  @Get('wallet')
  wallet(@CurrentUser('id') userId: string) {
    return this.payouts.getWallet(userId);
  }

  @Roles('EXECUTOR')
  @Get('mine')
  mine(@CurrentUser('id') userId: string) {
    return this.payouts.listMine(userId);
  }

  @Roles('ADMIN', 'SUPERADMIN')
  @Get()
  all(@Query('status') status?: PayoutStatus) {
    return this.payouts.listAll(status);
  }

  @Roles('ADMIN', 'SUPERADMIN')
  @Post(':id/approve')
  approve(@CurrentUser('id') adminId: string, @Param('id') id: string, @Body() b: { providerRef?: string }) {
    return this.payouts.approve(adminId, id, b?.providerRef);
  }

  @Roles('ADMIN', 'SUPERADMIN')
  @Post(':id/reject')
  reject(@CurrentUser('id') adminId: string, @Param('id') id: string, @Body() b: { reason: string }) {
    return this.payouts.reject(adminId, id, b.reason);
  }
}
