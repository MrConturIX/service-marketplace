import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Roles('CLIENT')
  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateOrderDto) {
    return this.orders.create(userId, dto);
  }

  @Get()
  list(@CurrentUser('id') userId: string, @Query('as') as: 'client' | 'executor' = 'client') {
    return this.orders.listForUser(userId, as);
  }

  @Roles('EXECUTOR')
  @Post(':id/deliver')
  deliver(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() dto: DeliverOrderDto) {
    return this.orders.deliver(userId, id, dto);
  }

  @Roles('CLIENT')
  @Post(':id/complete')
  complete(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.orders.complete(userId, id);
  }
}
