import type { Env } from './config.schema.js';

/** The parsed environment. Inject this instead of reading process.env. */
export class AppConfig {
  constructor(readonly env: Readonly<Env>) {}
}
