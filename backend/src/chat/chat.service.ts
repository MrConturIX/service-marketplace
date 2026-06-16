import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  // создать/получить диалог между клиентом и исполнителем
  async getOrCreate(clientId: string, executorId: string, orderId?: string) {
    const existing = await this.prisma.chat.findFirst({
      where: { clientId, executorId, orderId: orderId ?? null },
    });
    if (existing) return existing;
    return this.prisma.chat.create({ data: { clientId, executorId, orderId } });
  }

  async listChats(userId: string) {
    return this.prisma.chat.findMany({
      where: { OR: [{ clientId: userId }, { executorId: userId }] },
      orderBy: { lastMessageAt: 'desc' },
      include: {
        client: { select: { id: true, fullName: true, avatarUrl: true } },
        executor: { select: { id: true, fullName: true, avatarUrl: true } },
        messages: { take: 1, orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async assertParticipant(userId: string, chatId: string) {
    const chat = await this.prisma.chat.findUnique({ where: { id: chatId } });
    if (!chat) throw new NotFoundException('Диалог не найден');
    if (chat.clientId !== userId && chat.executorId !== userId) throw new ForbiddenException();
    return chat;
  }

  async messages(userId: string, chatId: string) {
    await this.assertParticipant(userId, chatId);
    return this.prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async send(userId: string, chatId: string, body: string, attachments?: string[]) {
    await this.assertParticipant(userId, chatId);
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { chatId, senderId: userId, body, attachments: attachments ?? undefined },
      }),
      this.prisma.chat.update({ where: { id: chatId }, data: { lastMessageAt: new Date() } }),
    ]);
    return message;
  }
}
