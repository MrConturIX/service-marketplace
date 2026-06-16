import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  // Отзыв можно оставить только на завершённый заказ, один раз
  async create(authorId: string, dto: CreateReviewDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
      include: { review: true },
    });
    if (!order) throw new NotFoundException('Заказ не найден');
    if (order.clientId !== authorId) throw new ForbiddenException();
    if (order.status !== 'COMPLETED') throw new BadRequestException('Заказ ещё не завершён');
    if (order.review) throw new BadRequestException('Отзыв уже оставлен');

    return this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          orderId: order.id,
          serviceId: order.serviceId,
          authorId,
          targetId: order.executorId,
          rating: dto.rating,
          comment: dto.comment,
        },
      });
      // пересчёт денормализованного рейтинга услуги и исполнителя
      await this.recalc(tx, 'service', order.serviceId);
      await this.recalc(tx, 'user', order.executorId);
      return review;
    });
  }

  private async recalc(tx: any, kind: 'service' | 'user', id: string) {
    const where = kind === 'service' ? { serviceId: id } : { targetId: id };
    const agg = await tx.review.aggregate({
      where: { ...where, status: 'PUBLISHED' },
      _avg: { rating: true },
      _count: true,
    });
    const data = { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count };
    if (kind === 'service') await tx.service.update({ where: { id }, data });
    else await tx.user.update({ where: { id }, data });
  }

  listForService(serviceId: string) {
    return this.prisma.review.findMany({
      where: { serviceId, status: 'PUBLISHED' },
      orderBy: { createdAt: 'desc' },
      include: { author: { select: { fullName: true, avatarUrl: true } } },
    });
  }

  // модерация (админ): скрыть/опубликовать
  moderate(id: string, status: 'PUBLISHED' | 'HIDDEN') {
    return this.prisma.review.update({ where: { id }, data: { status } });
  }
}
