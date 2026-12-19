import { defineConfig } from '@poke-life/config/eslint';

export default [
  ...defineConfig({ tsconfigRootDir: import.meta.dirname }),
  { files: ['src/modules/stats/**'], rules: { 'poke/module-boundaries': 'off' } },
];
