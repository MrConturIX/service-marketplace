import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true, email: true, fullName: true, avatarUrl: true, headline: true,
        bio: true, skills: true, ratingAvg: true, ratingCount: true, twoFactorEnabled: true,
        roles: { select: { role: { select: { name: true } } } },
        wallet: { select: { availableCents: true, pendingCents: true, currency: true } },
      },
    });
  }

  updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({ where: { id: userId }, data: dto });
  }

  // Публичный профиль исполнителя
  async publicProfile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, fullName: true, avatarUrl: true, headline: true, bio: true,
        skills: true, ratingAvg: true, ratingCount: true, createdAt: true,
        services: { where: { status: 'ACTIVE' }, include: { images: { where: { isCover: true } } } },
      },
    });
    if (!user) throw new NotFoundException('Пользователь не найден');
    return user;
  }
}
