// Module boundaries of the API (design §6.6). A file under src/modules/<name>/ may import another
// module only along an edge listed here, and src/common/ may import no module. A new module needs
// its own row, or every file in it fails lint.
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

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

const WIRING = {
  'src/app.module.ts': 'the composition root, which wires each module into the app',
};

const OPEN_TO_TESTS = ['test/'];

const API_PACKAGE = '@poke-life/api';
const KNOWN = new Set([...INFRA, ...Object.keys(EDGES)]);

/** @param {string} path */
export const isTest = (path) => /\.test(\.[jt]s)?$/.test(path);

/**
 * @param {string} root
 * @param {string} path
 */
export function inside(root, path) {
  const rel = relative(root, path);
  return rel.split(sep)[0] !== '..' && !isAbsolute(rel);
}

/** @type {import('json-schema').JSONSchema4[]} */
export const ROOT_OPTION = [
  { type: 'object', properties: { root: { type: 'string' } }, additionalProperties: false },
];

/**
 * @typedef {{ area: 'common' } | { area: 'module', module: string }
 *   | { area: 'outside', path: string }} Place
 */

/** @param {string} file */
function apiRoot(file) {
  const parts = file.split(sep);
  const at = parts.findIndex(
    (part, i) => part === 'apps' && parts[i + 1] === 'api' && parts[i + 2] === 'src',
  );
  return at < 0 ? undefined : parts.slice(0, at + 2).join(sep);
}

/**
 * @param {string} root
 * @param {string} path
 * @returns {Place | undefined}
 */
function locate(root, path) {
  if (!inside(root, path)) return undefined;
  const parts = relative(root, path).split(sep);
  const [top, area, module] = parts;
  if (top === 'src' && area === 'common') return { area: 'common' };
  if (top === 'src' && area === 'modules' && module !== undefined)
    return { area: 'module', module };
  return { area: 'outside', path: parts.join('/') };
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

/** @param {string} specifier */
const isDomain = (specifier) =>
  specifier === '@poke-life/domain' || specifier.startsWith('@poke-life/domain/');

/**
 * @param {unknown} node
 * @returns {string | undefined}
 */
function pathOf(node) {
  const n = /** @type {import('estree').Node | null | undefined} */ (node);
  if (n?.type === 'Literal' && typeof n.value === 'string') return n.value;
  if (n?.type === 'TemplateLiteral' && n.expressions.length === 0)
    return n.quasis[0]?.value.cooked ?? undefined;
  return undefined;
}

/**
 * @callback Judge
 * @param {import('estree').Node} node Where to report.
 * @param {string | undefined} specifier The imported path, or undefined when no string names it.
 * @param {'import' | 'export' | 'passed'} how `export` for `export … from`, `passed` for an export
 *   of a binding the file imported, which its import statement was already judged for.
 * @returns {void}
 */

/**
 * Visits every import of a file: `import`, `import type`, `export … from`, `import()`,
 * `require()`, `import x = require()`, `import('…')` types, and an `export` of a binding the file
 * imported.
 * @param {import('eslint').Rule.RuleContext} context
 * @param {Judge} judge
 * @returns {import('eslint').Rule.RuleListener}
 */
export function importSources(context, judge) {
  /** @param {any} node */
  const passedOn = (node) => {
    if (node?.type !== 'Identifier') return;
    const def = context.sourceCode.getScope(node).set.get(node.name)?.defs[0];
    const statement = /** @type {any} */ (def?.type === 'ImportBinding' ? def.parent : undefined);
    if (statement?.type === 'ImportDeclaration') judge(node, pathOf(statement.source), 'passed');
    if (statement?.type === 'TSImportEqualsDeclaration')
      judge(node, pathOf(statement.moduleReference.expression), 'passed');
  };
  return {
    ImportDeclaration: (node) => {
      judge(node.source, pathOf(node.source), 'import');
    },
    ImportExpression: (node) => {
      judge(node.source, pathOf(node.source), 'import');
    },
    ExportAllDeclaration: (node) => {
      judge(node.source, pathOf(node.source), 'export');
    },
    ExportNamedDeclaration: (node) => {
      if (node.source) judge(node.source, pathOf(node.source), 'export');
      else for (const specifier of node.specifiers) passedOn(specifier.local);
      const declaration = /** @type {any} */ (node.declaration);
      if (declaration?.type === 'TSImportEqualsDeclaration') passedOn(declaration.id);
    },
    ExportDefaultDeclaration: (node) => {
      passedOn(node.declaration);
    },
    /** @param {any} node */
    TSExportAssignment: (node) => {
      passedOn(node.expression);
    },
    /** @param {any} node */
    TSExternalModuleReference: (node) => {
      judge(node.expression, pathOf(node.expression), 'import');
    },
    /** @param {any} node */
    TSImportType: (node) => {
      judge(node.source, pathOf(node.source), 'import');
    },
    CallExpression: (node) => {
      if (node.callee.type === 'Identifier' && node.callee.name === 'require') {
        const [argument] = node.arguments;
        judge(argument ?? node, pathOf(argument), 'import');
      }
    },
  };
}

/** @type {import('eslint').Rule.RuleModule} */
export const moduleBoundaries = {
  meta: {
    type: 'problem',
    docs: { description: 'Enforce the API module boundaries of design §6.6.' },
    schema: ROOT_OPTION,
    messages: {
      undeclared: 'Module "{{module}}" has no row in packages/config/eslint/module-boundaries.js.',
      crossing: 'Module "{{from}}" may not import module "{{to}}" (design §6.6).',
      common: 'src/common may not import a module ("{{to}}").',
      domain: '"{{from}}" may not import @poke-life/domain (design §6.6).',
      outside:
        '"{{file}}" is in no module: it may import infrastructure modules, not module "{{to}}" (design §6.6).',
      beyond:
        '"{{from}}" may not import "{{path}}": of apps/api outside src/modules and src/common, only test/ is open to it, and only in a test.',
      reexport:
        'Module "{{from}}" may not re-export "{{to}}": its importers would reach "{{to}}" without an edge (design §6.6).',
      escape: 'The path "{{specifier}}" leaves apps/api; import a package by its name.',
      test: 'Only a test may import the test file "{{specifier}}".',
      unknown:
        'This import has no fixed path, so the module-boundary rule cannot check it; write the path as a string.',
    },
  },
  create(context) {
    /** @type {string | undefined} */
    const root = context.options?.[0]?.root ?? apiRoot(context.filename);
    const isApi =
      root !== undefined && basename(root) === 'api' && basename(dirname(root)) === 'apps';
    const here = isApi ? locate(root, dirname(context.filename)) : undefined;
    if (!isApi || !here) return {};
    const from = here.area === 'module' ? here.module : undefined;
    const file = relative(root, context.filename).split(sep).join('/');
    const who = here.area === 'outside' ? file : (from ?? 'src/common');
    if (from !== undefined && !KNOWN.has(from)) {
      return {
        Program(node) {
          context.report({ node, messageId: 'undeclared', data: { module: from } });
        },
      };
    }

    /** @type {Judge} */
    const judge = (node, specifier, how) => {
      /** @param {string} messageId @param {Record<string, string>} [data] */
      const report = (messageId, data) => {
        if (how !== 'passed' || messageId === 'reexport') context.report({ node, messageId, data });
      };
      const reexport = how !== 'import';
      if (specifier === undefined) {
        report('unknown');
        return;
      }
      if (isDomain(specifier)) {
        if (from === undefined || !DOMAIN_USERS.includes(from)) report('domain', { from: who });
        else if (reexport) report('reexport', { from, to: '@poke-life/domain' });
        return;
      }
      const path =
        specifier === API_PACKAGE || specifier.startsWith(`${API_PACKAGE}/`)
          ? join(root, specifier.slice(API_PACKAGE.length))
          : specifier.startsWith('.') || isAbsolute(specifier)
            ? resolve(dirname(context.filename), specifier)
            : undefined;
      if (path === undefined) return;
      const target = locate(root, path);
      if (!target) {
        report('escape', { specifier });
      } else if (isTest(path) && !isTest(context.filename)) {
        report('test', { specifier });
      } else if (target.area === 'outside') {
        const harness =
          OPEN_TO_TESTS.some((open) => target.path.startsWith(open)) && isTest(context.filename);
        if (here.area !== 'outside' && !harness) report('beyond', { from: who, path: target.path });
      } else if (target.area !== 'module') {
        return;
      } else if (here.area === 'common') {
        report('common', { to: target.module });
      } else if (from === undefined) {
        if (!INFRA.includes(target.module) && !Object.hasOwn(WIRING, who))
          report('outside', { file: who, to: target.module });
      } else if (!KNOWN.has(target.module) || !allowed(from, target.module)) {
        report('crossing', { from, to: target.module });
      } else if (reexport && target.module !== from) {
        report('reexport', { from, to: target.module });
      }
    };

    return importSources(context, judge);
  },
};
