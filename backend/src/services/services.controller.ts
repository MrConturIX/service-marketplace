import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { QueryServicesDto } from './dto/query-services.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('services')
@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  // Публичный каталог — доступен гостям
  @Public()
  @Get()
  findAll(@Query() query: QueryServicesDto) {
    return this.services.findAll(query);
  }

  @Public()
  @Get(':idOrSlug')
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.services.findOne(idOrSlug);
  }

  // Управление услугами — только исполнитель
  @ApiBearerAuth()
  @Roles('EXECUTOR')
  @Post()
  create(@CurrentUser('id') userId: string, @Body() dto: CreateServiceDto) {
    return this.services.create(userId, dto);
  }

  @ApiBearerAuth()
  @Roles('EXECUTOR')
  @Patch(':id')
  update(@CurrentUser('id') userId: string, @Param('id') id: string, @Body() dto: UpdateServiceDto) {
    return this.services.update(userId, id, dto);
  }

  @ApiBearerAuth()
  @Roles('EXECUTOR')
  @Delete(':id')
  remove(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.services.remove(userId, id);
  }
}
