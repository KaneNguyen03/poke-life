import { ingredientSchema } from '@poke-life/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { ApiClient } from '../../shared/api/client.js';

export const ingredientsQuery = (client: Pick<ApiClient, 'publicGet'>) =>
  queryOptions({
    queryKey: ['ingredients'],
    queryFn: () => client.publicGet('/ingredients', ingredientSchema.array()),
  });
