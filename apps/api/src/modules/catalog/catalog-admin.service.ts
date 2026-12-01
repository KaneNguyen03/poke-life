import { randomUUIDv7 } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  AdminIngredientView,
  AdminProductView,
  CatalogPageQuery,
  CreateIngredientBody,
  CreateProductBody,
  PatchIngredientBody,
  PatchProductBody,
  RecipeItem,
} from '@poke-life/contracts';
import { Prisma } from '@prisma/client';
import { AppError, type FieldError } from '../../common/app-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  definedFields,
  pageOf,
  productInclude,
  toAdminIngredient,
  toAdminProduct,
} from './catalog.views.js';

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

async function writing<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isPrismaError(error, 'P2002')) throw new AppError('SLUG_TAKEN', 'This slug is in use.');
    if (isPrismaError(error, 'P2025')) throw new AppError('NOT_FOUND', 'No such catalog item.');
    throw error;
  }
}

async function checkRecipe(tx: Prisma.TransactionClient, recipe: RecipeItem[]): Promise<void> {
  const ids = recipe.map((item) => item.ingredientId);
  const found = await tx.ingredient.findMany({
    where: { id: { in: ids } },
    select: { id: true, archivedAt: true },
  });
  const archivedById = new Map(found.map((row) => [row.id, row.archivedAt !== null]));
  const errors: FieldError[] = recipe.flatMap((item, index): FieldError[] => {
    const archived = archivedById.get(item.ingredientId);
    if (archived === false) return [];
    const code = archived === undefined ? 'unknown_ingredient' : 'archived_ingredient';
    return [{ path: `recipe.${index}.ingredientId`, code }];
  });
  if (errors.length > 0)
    throw new AppError('VALIDATION_FAILED', 'The recipe names a missing or archived ingredient.', {
      errors,
    });
}

@Injectable()
export class CatalogAdminService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async ingredientPage(page: CatalogPageQuery): Promise<AdminIngredientView[]> {
    const rows = await this.prisma.ingredient.findMany(pageOf(page, {}));
    return rows.map(toAdminIngredient);
  }

  async createIngredient(body: CreateIngredientBody): Promise<AdminIngredientView> {
    const row = await writing(() =>
      this.prisma.ingredient.create({ data: { id: randomUUIDv7(), ...body } }),
    );
    return toAdminIngredient(row);
  }

  async updateIngredient(id: string, body: PatchIngredientBody): Promise<AdminIngredientView> {
    const row = await writing(() =>
      this.prisma.ingredient.update({ where: { id }, data: definedFields(body) }),
    );
    return toAdminIngredient(row);
  }

  async archiveIngredient(id: string): Promise<AdminIngredientView> {
    await this.prisma.ingredient.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    const row = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!row) throw new AppError('NOT_FOUND', 'No such ingredient.');
    return toAdminIngredient(row);
  }

  async productPage(page: CatalogPageQuery): Promise<AdminProductView[]> {
    const rows = await this.prisma.product.findMany({
      ...pageOf(page, {}),
      include: productInclude,
    });
    return rows.map(toAdminProduct);
  }

  async createProduct(body: CreateProductBody): Promise<AdminProductView> {
    const { recipe, kcal, ...fields } = body;
    const row = await writing(() =>
      this.prisma.$transaction(async (tx) => {
        if (recipe) await checkRecipe(tx, recipe);
        return tx.product.create({
          data: {
            id: randomUUIDv7(),
            ...fields,
            kcal: kcal ?? null,
            ...(recipe ? { recipe: { createMany: { data: recipe } } } : {}),
          },
          include: productInclude,
        });
      }),
    );
    return toAdminProduct(row);
  }

  async updateProduct(id: string, body: PatchProductBody): Promise<AdminProductView> {
    const current = await this.prisma.product.findUnique({ where: { id }, select: { kind: true } });
    if (!current) throw new AppError('NOT_FOUND', 'No such product.');
    if (current.kind === 'SIGNATURE_BOWL' && body.kcal !== undefined)
      throw new AppError('VALIDATION_FAILED', 'A signature bowl’s kcal comes from its recipe.', {
        errors: [{ path: 'kcal', code: 'custom' }],
      });
    const row = await writing(() =>
      this.prisma.product.update({
        where: { id },
        data: definedFields(body),
        include: productInclude,
      }),
    );
    return toAdminProduct(row);
  }

  async replaceRecipe(id: string, recipe: RecipeItem[]): Promise<AdminProductView> {
    const row = await this.prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({ where: { id }, select: { kind: true } });
      if (!current) throw new AppError('NOT_FOUND', 'No such product.');
      if (current.kind === 'SIDE') throw new AppError('BAD_REQUEST', 'A side has no recipe.');
      await checkRecipe(tx, recipe);
      await tx.$queryRaw`SELECT id FROM products WHERE id = ${id}::uuid FOR UPDATE`;
      await tx.productIngredient.deleteMany({ where: { productId: id } });
      await tx.productIngredient.createMany({
        data: recipe.map((item) => ({ productId: id, ...item })),
      });
      return tx.product.findUniqueOrThrow({ where: { id }, include: productInclude });
    });
    return toAdminProduct(row);
  }

  async archiveProduct(id: string): Promise<AdminProductView> {
    await this.prisma.product.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    const row = await this.prisma.product.findUnique({ where: { id }, include: productInclude });
    if (!row) throw new AppError('NOT_FOUND', 'No such product.');
    return toAdminProduct(row);
  }
}
