// Module boundaries of the API (design §6.6). A file under src/modules/<name>/ may import another
// module only along an edge listed here, and src/common/ may import no module. A new module needs
// its own row, or every file in it fails lint.
import { dirname, resolve, sep } from 'node:path';

/** Infrastructure modules: any module may use them; they use only `config`. */
const INFRA = ['config', 'prisma', 'logger', 'http'];

/** @type {Record<string, string[]>} Product module → the product modules it may call (§6.6). */
const EDGES = {
  auth: ['users'],
  users: [],
  demo: ['users'],
  catalog: [],
  orders: ['catalog', 'demo'],
  payments: ['orders'],
  realtime: [],
  chat: ['realtime', 'demo'],
  stats: ['demo'],
  ai: ['catalog'],
};

/** Modules that may import `@poke-life/domain`. */
const DOMAIN_USERS = ['catalog', 'orders', 'ai'];

const KNOWN = new Set([...INFRA, ...Object.keys(EDGES)]);

/**
 * @typedef {{ root: string, area: 'common' | 'other' } | { root: string, area: 'module', module: string }} Place
 */

/**
 * Where a path sits: under `<root>/src/modules/<module>/`, `<root>/src/common/`, or elsewhere.
 * @param {string} path
 * @returns {Place | undefined}
 */
function locate(path) {
  const parts = path.split(sep);
  const src = parts.lastIndexOf('src');
  if (src < 0) return undefined;
  const root = parts.slice(0, src).join(sep);
  if (parts[src + 1] === 'common') return { root, area: 'common' };
  const module = parts[src + 2];
  if (parts[src + 1] === 'modules' && module !== undefined && parts.length > src + 3)
    return { root, area: 'module', module };
  return { root, area: 'other' };
}

/**
 * @param {string} from
 * @param {string} to
 */
function allowed(from, to) {
  if (from === to) return true;
  if (INFRA.includes(from)) return to === 'config';
  return INFRA.includes(to) || (EDGES[from] ?? []).includes(to);
}

/** @type {import('eslint').Rule.RuleModule} */
export const moduleBoundaries = {
  meta: {
    type: 'problem',
    docs: { description: 'Enforce the API module boundaries of design §6.6.' },
    schema: [],
    messages: {
      undeclared: 'Module "{{module}}" has no row in packages/config/eslint/module-boundaries.js.',
      crossing: 'Module "{{from}}" may not import module "{{to}}" (design §6.6).',
      common: 'src/common may not import a module ("{{to}}").',
      domain: 'Module "{{from}}" may not import @poke-life/domain (design §6.6).',
    },
  },
  create(context) {
    const here = locate(context.filename);
    if (!here || here.area === 'other') return {};
    const from = here.area === 'module' ? here.module : undefined;
    if (from !== undefined && !KNOWN.has(from)) {
      return {
        Program(node) {
          context.report({ node, messageId: 'undeclared', data: { module: from } });
        },
      };
    }

    /**
     * @param {import('estree').ImportDeclaration | import('estree').ExportNamedDeclaration
     *   | import('estree').ExportAllDeclaration | import('estree').ImportExpression} node
     */
    function check(node) {
      const source = node.source;
      if (!source || source.type !== 'Literal') return;
      if (typeof source.value !== 'string') return;
      const specifier = source.value;
      if (specifier === '@poke-life/domain' || specifier.startsWith('@poke-life/domain/')) {
        if (from === undefined || !DOMAIN_USERS.includes(from))
          context.report({ node: source, messageId: 'domain', data: { from: from ?? 'common' } });
        return;
      }
      if (!specifier.startsWith('.')) return;
      const target = locate(resolve(dirname(context.filename), specifier));
      if (target?.area !== 'module' || target.root !== here?.root) return;
      if (from === undefined) {
        context.report({ node: source, messageId: 'common', data: { to: target.module } });
      } else if (!KNOWN.has(target.module) || !allowed(from, target.module)) {
        context.report({ node: source, messageId: 'crossing', data: { from, to: target.module } });
      }
    }

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};
