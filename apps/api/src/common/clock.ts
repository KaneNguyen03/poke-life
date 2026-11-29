/**
 * The API's time source. Access-token expiry, refresh rotation and the sandbox cleanup cutoff all
 * read it, so tests move them together and the cleanup's "15 minutes" is measured on the same clock
 * as the token's lifetime. The auth module provides the instance (`AccessTokensModule`).
 */
export class Clock {
  now(): Date {
    return new Date();
  }
}
