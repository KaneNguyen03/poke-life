import { Module } from '@nestjs/common';
import { DemoModule } from '../demo/demo.module.js';

@Module({ imports: [DemoModule] })
export class StatsModule {}
