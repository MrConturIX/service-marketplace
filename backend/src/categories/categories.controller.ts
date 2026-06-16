import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CategoriesService } from './categories.service';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private categories: CategoriesService) {}

  @Public() @Get()
  tree() { return this.categories.tree(); }

  @ApiBearerAuth() @Roles('ADMIN', 'SUPERADMIN') @Post()
  create(@Body() body: any) { return this.categories.create(body); }

  @ApiBearerAuth() @Roles('ADMIN', 'SUPERADMIN') @Patch(':id')
  update(@Param('id') id: string, @Body() body: any) { return this.categories.update(id, body); }
}
