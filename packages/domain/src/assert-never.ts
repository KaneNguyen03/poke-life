/**
 * Marks a branch the type checker has proven unreachable, such as the default
 * case of a switch over a closed union. Throws if it is reached at runtime.
 */
export function assertNever(value: never, message = 'Unexpected value'): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`);
}
