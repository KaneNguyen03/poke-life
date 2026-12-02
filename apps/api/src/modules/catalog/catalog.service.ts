import { Inject, Injectable } from '@nestjs/common';
import type {
  BowlQuoteView,
  CatalogPageQuery,
  IngredientView,
  ProductView,
  QuoteBody,
} from '@poke-life/contracts';
import { quoteBowl } from '@poke-life/domain';
import { PrismaService } from '../prisma/prisma.service.js';
import { ACTIVE, pageOf, productInclude, toIngredient, toProduct } from './catalog.views.js';

@Injectable()
export class CatalogService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async ingredients(): Promise<IngredientView[]> {
    const rows = await this.prisma.ingredient.findMany({ where: ACTIVE, orderBy: { slug: 'asc' } });
    return rows.map(toIngredient);
  }

  async ingredientPage(page: CatalogPageQuery): Promise<IngredientView[]> {
    const rows = await this.prisma.ingredient.findMany(pageOf(page, ACTIVE));
    return rows.map(toIngredient);
  }

  async productPage(page: CatalogPageQuery): Promise<ProductView[]> {
    const rows = await this.prisma.product.findMany({
      ...pageOf(page, ACTIVE),
      include: productInclude,
    });
    return rows.map(toProduct);
  }

  async productBySlug(slug: string): Promise<ProductView | null> {
    const row = await this.prisma.product.findFirst({
      where: { slug, ...ACTIVE },
      include: productInclude,
    });
    return row && toProduct(row);
  }

  async productById(id: string): Promise<ProductView | null> {
    const row = await this.prisma.product.findFirst({
      where: { id, ...ACTIVE },
      include: productInclude,
    });
    return row && toProduct(row);
  }

  async quote(body: QuoteBody): Promise<BowlQuoteView> {
    return quoteBowl(await this.ingredients(), body.selection);
  }
}
