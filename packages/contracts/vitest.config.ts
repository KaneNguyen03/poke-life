import { allureReporters } from '@poke-life/config/allure';
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { ...allureReporters() } });
