import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private reviews: ReviewsService) {}

  @ApiBearerAuth() @Roles('CLIENT') @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateReviewDto) {
    return this.reviews.create(userId, dto);
  }

  @Public() @Get()
  forService(@Query('serviceId') serviceId: string) {
    return this.reviews.listForService(serviceId);
  }

  @ApiBearerAuth() @Roles('ADMIN', 'SUPERADMIN') @Patch(':id/moderate')
  moderate(@Param('id') id: string, @Body() b: { status: 'PUBLISHED' | 'HIDDEN' }) {
    return this.reviews.moderate(id, b.status);
  }
}
