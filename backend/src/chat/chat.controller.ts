import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('chat')
@ApiBearerAuth()
@Controller('chats')
export class ChatController {
  constructor(private chat: ChatService) {}

  @Get()
  list(@CurrentUser('id') userId: string) { return this.chat.listChats(userId); }

  @Get(':id/messages')
  messages(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.chat.messages(userId, id);
  }

  @Post('messages')
  send(@CurrentUser('id') userId: string, @Body() dto: SendMessageDto) {
    return this.chat.send(userId, dto.chatId, dto.body, dto.attachments);
  }
}
