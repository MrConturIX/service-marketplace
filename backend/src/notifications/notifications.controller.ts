import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser('id') id: string) { return this.notifications.list(id); }

  @Get('unread-count')
  count(@CurrentUser('id') id: string) { return this.notifications.unreadCount(id); }

  @Post('read-all')
  readAll(@CurrentUser('id') id: string) { return this.notifications.markAllRead(id); }
}
