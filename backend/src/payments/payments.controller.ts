import { Body, Controller, Headers, Param, Post, RawBodyRequest, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { PaymentsService } from './payments.service';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  // Клиент инициирует оплату заказа → получает clientSecret для Stripe.js
  @ApiBearerAuth()
  @Roles('CLIENT')
  @Post('checkout/:orderId')
  checkout(@CurrentUser('id') userId: string, @Param('orderId') orderId: string) {
    return this.payments.createCheckout(userId, orderId);
  }

  // Webhook Stripe — без авторизации, проверяется по подписи.
  // ВАЖНО: для этого роута в main.ts нужно включить rawBody (см. комментарий ниже).
  @Public()
  @Post('webhook/stripe')
  stripeWebhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') sig: string) {
    return this.payments.handleStripeWebhook(req.rawBody as Buffer, sig);
  }
}
