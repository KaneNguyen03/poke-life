import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { ESLint, RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { pureImports } from './pure-packages.js';

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser, ecmaVersion: 'latest', sourceType: 'module' },
});

const DOMAIN = '/repo/packages/domain';
const CONTRACTS = '/repo/packages/contracts';
/** @param {string} root @param {string} file */
const at = (root, file) => ({ filename: `${root}/src/${file}`, options: [{ root }] });
/** @param {string} name @param {string} specifier @param {string} allowed */
const outside = (name, specifier, allowed) => ({
  messageId: 'outside',
  data: { name, specifier, allowed },
});

ruleTester.run('pure-imports', pureImports, {
  valid: [
    {
      name: 'domain imports its own files',
      ...at(DOMAIN, 'bowl.ts'),
      code: "import { assertNever } from './assert-never.js';\nexport * from './order-status.js';",
    },
    {
      name: 'contracts imports zod and its subpaths',
      ...at(CONTRACTS, 'auth.ts'),
      code: "import { z } from 'zod';\nimport * as mini from 'zod/mini';",
    },
    {
      name: 'a test is not judged',
      ...at(DOMAIN, 'bowl.test.ts'),
      code: "import { describe } from 'vitest';\nimport fc from 'fast-check';",
    },
    {
      name: 'contracts under a folder path that holds packages/domain/src keeps its own list',
      ...at('/home/packages/domain/src/co/packages/contracts', 'common.ts'),
      code: "import { z } from 'zod';",
    },
    {
      name: 'other workspaces are not judged',
      ...at('/repo/apps/api', 'modules/orders/orders.service.ts'),
      code: "import { readFileSync } from 'node:fs';",
    },
  ],
  invalid: [
    {
      name: 'gap 6: domain importing a framework',
      ...at(DOMAIN, 'bowl.ts'),
      code: "import type { Type } from '@nestjs/common';",
      errors: [outside('domain', '@nestjs/common', 'no package')],
    },
    {
      name: 'gap 6: domain importing Node I/O, in every form',
      ...at(DOMAIN, 'bowl.ts'),
      code: [
        "import { readFileSync } from 'node:fs';",
        "export * from 'node:path';",
        "const net = await import('node:net');",
        "type Fs = typeof import('fs');",
      ].join('\n'),
      errors: [
        outside('domain', 'node:fs', 'no package'),
        outside('domain', 'node:path', 'no package'),
        outside('domain', 'node:net', 'no package'),
        outside('domain', 'fs', 'no package'),
      ],
    },
    {
      name: 'gap 6: domain reaching another package by path',
      ...at(DOMAIN, 'bowl.ts'),
      code: "import { orderViewSchema } from '../../contracts/src/orders.js';",
      errors: [outside('domain', '../../contracts/src/orders.js', 'no package')],
    },
    {
      name: 'gap 6: a .spec.ts file is built, so it is judged',
      ...at(DOMAIN, 'bowl.spec.ts'),
      code: "import { describe } from 'vitest';",
      errors: [outside('domain', 'vitest', 'no package')],
    },
    {
      name: 'gap 6: a .test.mts file is built too',
      ...at(DOMAIN, 'bowl.test.mts'),
      code: "import { describe } from 'vitest';",
      errors: [outside('domain', 'vitest', 'no package')],
    },
    {
      name: 'gap 6: a source file importing a test file, which the rule does not judge',
      ...at(DOMAIN, 'bowl.ts'),
      code: "import { bowl } from './bowl.fixture.test.js';",
      errors: [{ messageId: 'test', data: { specifier: './bowl.fixture.test.js' } }],
    },
    {
      name: 'gap 6: domain under a folder path that holds packages/contracts/src keeps its list',
      ...at('/home/packages/contracts/src/co/packages/domain', 'bowl.ts'),
      code: "import { z } from 'zod';",
      errors: [outside('domain', 'zod', 'no package')],
    },
    {
      name: 'gap 6: a folder named packages/contracts/src inside domain is still domain',
      ...at(DOMAIN, 'packages/contracts/src/x.ts'),
      code: "import { z } from 'zod';",
      errors: [outside('domain', 'zod', 'no package')],
    },
    {
      name: 'gap 6: a test file imported without its extension, from a .cts file',
      ...at(DOMAIN, 'bowl.cts'),
      code: "import bowl = require('./bowl.fixture.test');",
      errors: [{ messageId: 'test', data: { specifier: './bowl.fixture.test' } }],
    },
    {
      name: 'gap 6: an import whose path is built at run time',
      ...at(DOMAIN, 'bowl.ts'),
      code: 'export const load = (m: string) => import(m);',
      errors: [{ messageId: 'unknown' }],
    },
    {
      name: 'gap 19: contracts importing a framework',
      ...at(CONTRACTS, 'common.ts'),
      code: "import type { Type } from '@nestjs/common';",
      errors: [outside('contracts', '@nestjs/common', 'zod')],
    },
    {
      name: 'gap 19: contracts importing another workspace package or a lookalike of zod',
      ...at(CONTRACTS, 'orders.ts'),
      code: "import { quoteBowl } from '@poke-life/domain';\nimport { x } from 'zodiac';",
      errors: [
        outside('contracts', '@poke-life/domain', 'zod'),
        outside('contracts', 'zodiac', 'zod'),
      ],
    },
  ],
});

describe('the lint config', () => {
  for (const name of ['domain', 'contracts'])
    it(`gaps 6 and 19: applies the pure-package rule to packages/${name}/src`, async () => {
      const cwd = fileURLToPath(new URL(`../../${name}`, import.meta.url));
      const config = await new ESLint({ cwd }).calculateConfigForFile(`${cwd}/src/index.ts`);
      assert.deepEqual(config?.rules?.['poke/pure-imports'], [2, { root: cwd }]);
    });
});
