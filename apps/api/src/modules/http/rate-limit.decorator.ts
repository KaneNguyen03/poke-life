import { SetMetadata } from '@nestjs/common';
import type { RateLimitName } from './rate-limiter.js';

export const RATE_LIMIT_METADATA = 'poke:rate-limit';

/** Counts the route under a named limit from `RATE_LIMITS`, keyed by client IP or user. */
export const RateLimit = (name: RateLimitName) => SetMetadata(RATE_LIMIT_METADATA, name);
