import { basename, dirname, isAbsolute, resolve } from 'node:path';
import { ROOT_OPTION, importSources, inside, isTest } from './module-boundaries.js';

/**
 * Workspace packages that hold no framework and no I/O (AGENTS.md, "Layout") → the packages their
 * code may import besides its own files. Their tests are not judged.
 * @type {Record<string, string[]>}
 */
export const PURE = { domain: [], contracts: ['zod'] };

/** @type {import('eslint').Rule.RuleModule} */
export const pureImports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Keep packages/domain and packages/contracts free of frameworks and I/O.',
    },
    schema: ROOT_OPTION,
    messages: {
      outside:
        'packages/{{name}} may import only its own files and {{allowed}}, not "{{specifier}}".',
      test: 'Only a test may import the test file "{{specifier}}".',
      unknown:
        'This import has no fixed path, so the pure-package rule cannot check it; write the path as a string.',
    },
  },
  create(context) {
    /** @type {string | undefined} */
    const root = context.options?.[0]?.root;
    const name = root !== undefined && basename(dirname(root)) === 'packages' ? basename(root) : '';
    const allow = Object.hasOwn(PURE, name) ? PURE[name] : undefined;
    if (root === undefined || !allow || isTest(context.filename)) return {};
    return importSources(context, (node, specifier, how) => {
      if (how === 'passed') return;
      if (specifier === undefined) {
        context.report({ node, messageId: 'unknown' });
        return;
      }
      const path =
        specifier.startsWith('.') || isAbsolute(specifier)
          ? resolve(dirname(context.filename), specifier)
          : undefined;
      const own =
        path === undefined
          ? allow.some((p) => specifier === p || specifier.startsWith(`${p}/`))
          : inside(root, path);
      if (path !== undefined && isTest(path))
        context.report({ node, messageId: 'test', data: { specifier } });
      else if (!own)
        context.report({
          node,
          messageId: 'outside',
          data: { name, specifier, allowed: allow.join(', ') || 'no package' },
        });
    });
  },
};
