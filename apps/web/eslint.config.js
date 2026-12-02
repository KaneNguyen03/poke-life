import { defineConfig } from '@poke-life/config/eslint';

export default [
  ...defineConfig({ tsconfigRootDir: import.meta.dirname, env: 'browser', react: true }),
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/features/admin/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)features/admin(/|$)',
              allowTypeImports: true,
              message:
                'Admin routes are lazy chunks (design §7.1): load features/admin only through import() in the route table.',
            },
          ],
        },
      ],
    },
  },
];
