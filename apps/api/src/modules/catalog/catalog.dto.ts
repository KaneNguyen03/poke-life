import {
  catalogPageQuerySchema,
  createIngredientBodySchema,
  createProductBodySchema,
  idParamsSchema,
  patchIngredientBodySchema,
  patchProductBodySchema,
  quoteBodySchema,
  replaceRecipeBodySchema,
  slugParamsSchema,
} from '@poke-life/contracts';
import { zodDto } from '../../common/zod-dto.js';

export class IdParams extends zodDto(idParamsSchema) {}
export class SlugParams extends zodDto(slugParamsSchema) {}
export class CatalogPageQuery extends zodDto(catalogPageQuerySchema) {}
export class QuoteBody extends zodDto(quoteBodySchema) {}
export class CreateIngredientBody extends zodDto(createIngredientBodySchema) {}
export class PatchIngredientBody extends zodDto(patchIngredientBodySchema) {}
export class CreateProductBody extends zodDto(createProductBodySchema) {}
export class PatchProductBody extends zodDto(patchProductBodySchema) {}
export class ReplaceRecipeBody extends zodDto(replaceRecipeBodySchema) {}
