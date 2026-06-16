import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service';

// @Global — MailService доступен любому модулю без явного импорта.
@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
