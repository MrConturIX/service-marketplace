import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN', 'SUPERADMIN') // весь контроллер только для админов
@Controller('admin')
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('dashboard') dashboard() { return this.admin.dashboard(); }

  @Get('users') users(@Query('q') q?: string, @Query('page') page = 1) { return this.admin.listUsers(q, +page); }

  @Patch('users/:id/status')
  setStatus(@CurrentUser('id') adminId: string, @Param('id') id: string, @Body() b: { status: 'ACTIVE' | 'BLOCKED' }) {
    return this.admin.setUserStatus(adminId, id, b.status);
  }

  @Post('services/:id/moderate')
  moderate(@CurrentUser('id') adminId: string, @Param('id') id: string, @Body() b: { action: 'approve' | 'reject'; reason?: string }) {
    return this.admin.moderateService(adminId, id, b.action, b.reason);
  }

  @Patch('settings/:key')
  setting(@CurrentUser('id') adminId: string, @Param('key') key: string, @Body() b: { value: unknown }) {
    return this.admin.setSetting(adminId, key, b.value);
  }

  @Get('transactions') transactions(@Query('page') page = 1) { return this.admin.listTransactions(+page); }
  @Get('logs') logs(@Query('page') page = 1) { return this.admin.logs(+page); }
}
