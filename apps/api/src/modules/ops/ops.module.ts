import { Logger, Module } from '@nestjs/common';
import { SentryLogger, sentryTarget } from './sentry-logger.js';

/**
 * Error reports (design §11.3, "Monitoring"): with `SENTRY_DSN` set, every error the API logs also
 * goes to Sentry; unset, errors go to the logs only and nothing connects anywhere for them.
 */
@Module({})
export class OpsModule {
  constructor() {
    const dsn = process.env.SENTRY_DSN?.trim();
    if (!dsn) return;
    const target = sentryTarget(dsn);
    if (!target) {
      new Logger(OpsModule.name).warn('error_reports_off reason=SENTRY_DSN_not_a_dsn');
      return;
    }
    Logger.overrideLogger(new SentryLogger(target));
  }
}
