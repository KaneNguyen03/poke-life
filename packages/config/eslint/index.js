// Shared ESLint flat config. Each workspace re-exports one of these from its own
// eslint.config.js, so `eslint .` run inside a workspace lints only that workspace.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { moduleBoundaries } from './module-boundaries.js';
import { pureImports } from './pure-packages.js';

/**
 * @param {{ tsconfigRootDir: string, env?: 'node' | 'browser', react?: boolean }} options
 */
export function defineConfig({ tsconfigRootDir, env = 'node', react = false }) {
  return tseslint.config(
    { ignores: ['dist/**', 'coverage/**'] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        globals: env === 'browser' ? globals.browser : globals.node,
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: {
        '@typescript-eslint/consistent-type-imports': 'error',
        // Nest modules are empty classes that carry a decorator.
        '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
        '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      },
    },
    {
      files: ['src/**/*.{ts,mts,cts,tsx}'],
      plugins: {
        poke: { rules: { 'module-boundaries': moduleBoundaries, 'pure-imports': pureImports } },
      },
      rules: {
        'poke/module-boundaries': ['error', { root: tsconfigRootDir }],
        'poke/pure-imports': ['error', { root: tsconfigRootDir }],
      },
    },
    react ? reactHooks.configs.flat['recommended-latest'] : {},
    {
      files: ['**/*.js', '**/*.mjs'],
      ...tseslint.configs.disableTypeChecked,
    },
    prettier,
  );
}
