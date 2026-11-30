import { Module } from '@nestjs/common';
import { PrismaModule } from '../../src/modules/prisma/prisma.module.js';
import { FixtureController } from './fixture.controller.js';

@Module({ imports: [PrismaModule], controllers: [FixtureController] })
export class FixtureModule {}
