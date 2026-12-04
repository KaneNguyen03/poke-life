import { defineConfig } from '@poke-life/config/eslint';

export default [
  ...defineConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ['playwright.config.ts'],
    languageOptions: {
      parserOptions: {
        projectService: false,
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
];
