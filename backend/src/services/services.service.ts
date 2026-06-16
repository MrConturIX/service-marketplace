import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { QueryServicesDto } from './dto/query-services.dto';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9а-яё\s-]/gi, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 80) +
    '-' +
    Math.random().toString(36).slice(2, 7)
  );
}

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  // --- Публичный каталог с фильтрами и пагинацией ---
  async findAll(query: QueryServicesDto) {
    const { page = 1, limit = 12 } = query;

    const where: Prisma.ServiceWhereInput = {
      status: 'ACTIVE',
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.minRating ? { ratingAvg: { gte: query.minRating } } : {}),
      ...(query.minPrice || query.maxPrice
        ? {
            priceCents: {
              ...(query.minPrice ? { gte: query.minPrice } : {}),
              ...(query.maxPrice ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.service.findMany({
        where,
        orderBy: { [query.sortBy ?? 'createdAt']: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          images: { where: { isCover: true }, take: 1 },
          category: { select: { name: true, slug: true } },
          executor: { select: { id: true, fullName: true, avatarUrl: true, ratingAvg: true } },
        },
      }),
      this.prisma.service.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findOne(idOrSlug: string) {
    const service = await this.prisma.service.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: {
        images: { orderBy: { sortOrder: 'asc' } },
        category: true,
        executor: {
          select: { id: true, fullName: true, avatarUrl: true, headline: true, ratingAvg: true, ratingCount: true },
        },
        reviews: {
          where: { status: 'PUBLISHED' },
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: { author: { select: { fullName: true, avatarUrl: true } } },
        },
      },
    });
    if (!service) throw new NotFoundException('Услуга не найдена');
    return service;
  }

  // --- Создание (только EXECUTOR), уходит на модерацию ---
  async create(executorId: string, dto: CreateServiceDto) {
    return this.prisma.service.create({
      data: {
        ...dto,
        executorId,
        slug: slugify(dto.title),
        status: 'PENDING_REVIEW',
      },
    });
  }

  async update(executorId: string, id: string, dto: UpdateServiceDto) {
    await this.assertOwnership(executorId, id);
    return this.prisma.service.update({
      where: { id },
      data: { ...dto, status: 'PENDING_REVIEW' }, // повторная модерация после правок
    });
  }

  async remove(executorId: string, id: string) {
    await this.assertOwnership(executorId, id);
    // мягкое удаление — архивируем, чтобы не ломать историю заказов
    return this.prisma.service.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
  }

  private async assertOwnership(executorId: string, id: string) {
    const svc = await this.prisma.service.findUnique({ where: { id }, select: { executorId: true } });
    if (!svc) throw new NotFoundException('Услуга не найдена');
    if (svc.executorId !== executorId) {
      throw new ForbiddenException('Можно редактировать только свои услуги');
    }
  }
}
