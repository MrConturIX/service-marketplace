import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  // дерево категорий (верхний уровень + потомки)
  tree() {
    return this.prisma.category.findMany({
      where: { parentId: null, isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { children: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } },
    });
  }

  create(data: { name: string; slug: string; parentId?: string; iconUrl?: string }) {
    return this.prisma.category.create({ data });
  }

  update(id: string, data: { name?: string; isActive?: boolean; sortOrder?: number }) {
    return this.prisma.category.update({ where: { id }, data });
  }
}
