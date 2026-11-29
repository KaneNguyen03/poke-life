import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { FixtureModule } from './fixture.module.js';

// The real API plus the fixture routes, for the PR 4a live scenario. Run from apps/api:
// node --env-file-if-exists=../../.env --conditions=@poke-life/source \
//   --import @swc-node/register/esm-register test/fixtures/main.ts

@Module({ imports: [AppModule, FixtureModule] })
class FixtureAppModule {}

async function bootstrap(): Promise<void> {
  const app = configureApp(await NestFactory.create(FixtureAppModule));
  await app.listen(Number(process.env.PORT ?? 3000));
}

void bootstrap();
