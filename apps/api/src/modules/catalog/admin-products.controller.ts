import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import type { AdminProductView } from '@poke-life/contracts';
import { Policy } from '../../common/policy.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { CatalogAdminService } from './catalog-admin.service.js';
import {
  CatalogPageQuery,
  CreateProductBody,
  IdParams,
  PatchProductBody,
  ReplaceRecipeBody,
} from './catalog.dto.js';

@Controller('admin/products')
export class AdminProductsController {
  constructor(@Inject(CatalogAdminService) private readonly admin: CatalogAdminService) {}

  @Get()
  @Policy.admin()
  list(@Query() query: CatalogPageQuery): Promise<AdminProductView[]> {
    return this.admin.productPage(query);
  }

  @Post()
  @Policy.admin({ real: true })
  @RateLimit('writes')
  create(@Body() body: CreateProductBody): Promise<AdminProductView> {
    return this.admin.createProduct(body);
  }

  @Patch(':id')
  @Policy.admin({ real: true })
  @RateLimit('writes')
  update(@Param() params: IdParams, @Body() body: PatchProductBody): Promise<AdminProductView> {
    return this.admin.updateProduct(params.id, body);
  }

  @Patch(':id/recipe')
  @Policy.admin({ real: true })
  @RateLimit('writes')
  replaceRecipe(
    @Param() params: IdParams,
    @Body() body: ReplaceRecipeBody,
  ): Promise<AdminProductView> {
    return this.admin.replaceRecipe(params.id, body.recipe);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Policy.admin({ real: true })
  @RateLimit('writes')
  archive(@Param() params: IdParams): Promise<AdminProductView> {
    return this.admin.archiveProduct(params.id);
  }
}
