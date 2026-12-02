import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import type { BowlQuoteView, IngredientView, ProductView } from '@poke-life/contracts';
import { AppError } from '../../common/app-error.js';
import { Policy } from '../../common/policy.js';
import { CatalogPageQuery, QuoteBody, SlugParams } from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

@Controller()
export class CatalogController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get('ingredients')
  @Policy.public()
  ingredients(@Query() query: CatalogPageQuery): Promise<IngredientView[]> {
    return this.catalog.ingredientPage(query);
  }

  @Get('products')
  @Policy.public()
  products(@Query() query: CatalogPageQuery): Promise<ProductView[]> {
    return this.catalog.productPage(query);
  }

  @Get('products/:slug')
  @Policy.public()
  async product(@Param() params: SlugParams): Promise<ProductView> {
    const product = await this.catalog.productBySlug(params.slug);
    if (!product) throw new AppError('NOT_FOUND', 'No such product.');
    return product;
  }

  @Post('bowls/quote')
  @HttpCode(200)
  @Policy.public()
  quote(@Body() body: QuoteBody): Promise<BowlQuoteView> {
    return this.catalog.quote(body);
  }
}
