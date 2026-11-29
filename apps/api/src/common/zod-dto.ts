import type { z } from 'zod';

/** A class whose instances are the schema's output, so `@Body() body: EchoBody` carries the schema. */
export interface ZodDto<S extends z.ZodType> {
  new (): z.output<S>;
  readonly schema: S;
}

/**
 * Makes a parameter type from a Zod schema: `class EchoBody extends zodDto(echoSchema) {}`. The
 * global `ZodValidationPipe` reads the schema from the parameter's type and parses with it.
 */
export function zodDto<S extends z.ZodType>(schema: S): ZodDto<S> {
  const base = function ZodDtoBase() {
    // Instances only type the parsed value; the pipe returns the schema's output, not an instance.
  };
  return Object.assign(base, { schema }) as unknown as ZodDto<S>;
}

export function schemaOf(metatype: unknown): z.ZodType | undefined {
  if (typeof metatype !== 'function' || !('schema' in metatype)) return undefined;
  const { schema } = metatype as { schema: unknown };
  return typeof schema === 'object' && schema !== null && 'safeParse' in schema
    ? (schema as z.ZodType)
    : undefined;
}
