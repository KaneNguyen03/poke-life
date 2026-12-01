import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import type { AdminIngredientView } from '@poke-life/contracts';
import { Policy } from '../../common/policy.js';
import { RateLimit } from '../http/rate-limit.decorator.js';
import { CatalogAdminService } from './catalog-admin.service.js';
import {
  CatalogPageQuery,
  CreateIngredientBody,
  IdParams,
  PatchIngredientBody,
} from './catalog.dto.js';

@Controller('admin/ingredients')
export class AdminIngredientsController {
  constructor(@Inject(CatalogAdminService) private readonly admin: CatalogAdminService) {}

  @Get()
  @Policy.admin()
  list(@Query() query: CatalogPageQuery): Promise<AdminIngredientView[]> {
    return this.admin.ingredientPage(query);
  }

  @Post()
  @Policy.admin({ real: true })
  @RateLimit('writes')
  create(@Body() body: CreateIngredientBody): Promise<AdminIngredientView> {
    return this.admin.createIngredient(body);
  }

  @Patch(':id')
  @Policy.admin({ real: true })
  @RateLimit('writes')
  update(
    @Param() params: IdParams,
    @Body() body: PatchIngredientBody,
  ): Promise<AdminIngredientView> {
    return this.admin.updateIngredient(params.id, body);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Policy.admin({ real: true })
  @RateLimit('writes')
  archive(@Param() params: IdParams): Promise<AdminIngredientView> {
    return this.admin.archiveIngredient(params.id);
  }
}
