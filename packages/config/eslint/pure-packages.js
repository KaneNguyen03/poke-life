import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { importSources, isTest } from './module-boundaries.js';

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
    schema: [],
    messages: {
      outside:
        'packages/{{name}} may import only its own files and {{allowed}}, not "{{specifier}}".',
      test: 'Only a test may import the test file "{{specifier}}".',
      unknown:
        'This import has no fixed path, so the pure-package rule cannot check it; write the path as a string.',
    },
  },
  create(context) {
    const parts = context.filename.split(sep);
    const at = parts.findIndex(
      (part, i) =>
        part === 'packages' && parts[i + 2] === 'src' && Object.hasOwn(PURE, parts[i + 1] ?? ''),
    );
    const name = parts[at + 1] ?? '';
    const allow = at < 0 ? undefined : PURE[name];
    if (at < 0 || !allow || isTest(context.filename)) return {};
    const root = parts.slice(0, at + 2).join(sep);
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
          : relative(root, path).split(sep)[0] !== '..';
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
