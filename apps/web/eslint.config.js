import { defineConfig } from '@poke-life/config/eslint';

export default defineConfig({ tsconfigRootDir: import.meta.dirname, env: 'browser', react: true });
