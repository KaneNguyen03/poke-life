#!/usr/bin/env node
// A plan PR changes only the paths its section of docs/v2-plan.md lists, as data in
// docs/process/plan-scope.json. A path outside the section passes when the PR body's
// `## Scope` section names it (the plan: "Anything else needs a reason in the PR body").
//
//   node scripts/guards/plan-scope.mjs --pr 14                 a GitHub PR, diffed against origin/main
//   node scripts/guards/plan-scope.mjs --title "..." --body-file body.md [--base origin/main]
//   (CI passes PR_TITLE, PR_BODY, PR_NUMBER and BASE_SHA)
//
// The section is found by the PR title (exactly the plan's title) or a body line `Plan: PR <id>`.
// A PR with neither that changes product paths fails: it is a product change outside the plan.
// Prevents: #14 changing apps/api/tsconfig.json and vitest.config.ts outside its section, which
// only its body's Scope section made visible; a later PR that does the same silently.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { changedFiles, globToRegExp, matchesAny, prContext, root } from './lib.mjs';

export function loadScope() {
  return JSON.parse(readFileSync(join(root, 'docs/process/plan-scope.json'), 'utf8'));
}

function expand(globs, aliases) {
  return globs.flatMap((g) => (g.startsWith('@') ? aliases[g.slice(1)] : [g]));
}

export function scopeSection(body) {
  const m = /^##\s+Scope\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(body ?? '');
  return m ? m[1] : '';
}

export function findSection(scope, title, body) {
  const norm = (s) => s.trim().replace(/\s+/g, ' ');
  for (const [id, s] of Object.entries(scope.sections))
    if (norm(s.title) === norm(title)) return id;
  const m = /^Plan:\s*PR\s+(\w+)\s*$/im.exec(body ?? '');
  if (m && scope.sections[m[1]]) return m[1];
  return null;
}

// A path is explained when the Scope section names it in backticks, or names in backticks a
// directory of at least two levels that contains it (`apps/api/test/`), so that a passing
// mention such as "no product code in apps/" explains nothing.
function explained(path, text) {
  const named = [...text.matchAll(/`([^`\s]+)`/g)].map((m) => m[1].replace(/\/\*\*$|\/$/, ''));
  return named.some((n) => n === path || (n.split('/').length >= 2 && path.startsWith(`${n}/`)));
}

export function checkScope({ title, body, files, number, scope = loadScope() }) {
  if (number && scope.exempt[number])
    return { ok: true, lines: [`PR #${number} is exempt: ${scope.exempt[number]}`] };
  const id = findSection(scope, title, body);
  if (!id) {
    const product = files.filter((f) => matchesAny(f, scope.productPaths));
    if (!product.length)
      return { ok: true, lines: ['Not a plan PR, and it changes no product path.'] };
    return {
      ok: false,
      lines: [
        'This PR changes product paths but is not mapped to a section of docs/v2-plan.md.',
        "Use the plan's PR title exactly, or add a body line `Plan: PR <id>`.",
        ...product.map((f) => `  ${f}`),
      ],
    };
  }
  const allowed = [...scope.always, ...expand(scope.sections[id].paths, scope.aliases)];
  const text = scopeSection(body);
  const outside = files.filter((f) => !matchesAny(f, allowed));
  const unexplained = outside.filter((f) => !explained(f, text));
  const lines = [
    `Plan PR ${id}: ${scope.sections[id].title}`,
    `${files.length} changed, ${outside.length} outside the section.`,
  ];
  for (const f of outside)
    lines.push(`  ${unexplained.includes(f) ? 'NOT EXPLAINED' : 'explained in ## Scope'}: ${f}`);
  if (unexplained.length)
    lines.push(
      'Name each path (or its directory) in the body under `## Scope` with the reason, or move the change to its own PR.',
    );
  return { ok: unexplained.length === 0, id, outside, unexplained, lines };
}

export { globToRegExp };

if (import.meta.url === `file://${process.argv[1]}`) {
  const ctx = prContext();
  const result = checkScope({ ...ctx, files: changedFiles(ctx.base, ctx.head) });
  console[result.ok ? 'log' : 'error'](result.lines.join('\n'));
  process.exit(result.ok ? 0 : 1);
}
