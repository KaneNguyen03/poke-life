import { Injectable, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { AppError, type FieldError } from '../../common/app-error.js';
import { schemaOf } from '../../common/zod-dto.js';

const PARTS = { body: 'body', query: 'query string', param: 'route parameters' } as const;

/** One entry per problem; an unknown key is reported at its own path. */
export function fieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.flatMap((issue): FieldError[] => {
    const path = issue.path.map(String);
    if (issue.code === 'unrecognized_keys')
      return issue.keys.map((key) => ({ path: [...path, key].join('.'), code: issue.code }));
    return [{ path: path.join('.'), code: issue.code }];
  });
}

/**
 * Parses body, query and params with the Zod schema of the parameter's type (`zodDto`), and
 * returns the parsed value (design §6.1). A body, query or param without a schema is a
 * programming error and fails closed with 500, so no unparsed input reaches a handler.
 */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (metadata.type === 'custom') return value;
    const schema = schemaOf(metadata.metatype);
    if (!schema)
      throw new AppError(
        'INTERNAL',
        `@${metadata.type === 'param' ? 'Param' : metadata.type === 'query' ? 'Query' : 'Body'}() needs a zodDto type.`,
      );
    const result = schema.safeParse(value ?? {});
    if (result.success) return result.data;
    throw new AppError('VALIDATION_FAILED', `The ${PARTS[metadata.type]} is invalid.`, {
      errors: fieldErrors(result.error),
    });
  }
}
