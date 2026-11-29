import { Module } from '@nestjs/common';
import { AppConfig } from './app-config.js';
import { parseEnv } from './config.schema.js';

/** Parses the environment when the app boots. A missing variable fails the boot and names it. */
@Module({
  providers: [{ provide: AppConfig, useFactory: () => new AppConfig(parseEnv(process.env)) }],
  exports: [AppConfig],
})
export class ConfigModule {}
