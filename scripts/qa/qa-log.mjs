#!/usr/bin/env node
// qa-log.mjs [--from 11] [--to N] [--write <file>]
//
// Builds the QA log from GitHub, so no row depends on someone remembering to write it: one row
// per pull request from --from on, with its state and merge commit, every QA review (verdict,
// reviewed commit, link), the CI runs on the last reviewed commit, the `qa-review` commit status of
// the head with its description (decision 11: who saw the final commit), and the review and CI
// folders on the qa-logs branch. Prints Markdown, or writes it to --write.
// Run on every merge to main by .github/workflows/qa-log.yml, which stores the result as
// qa-logs:qa-log.md, the only copy. Self-test: scripts/qa/qa.test.sh (with a stub gh).
//
// Text from GitHub is untrusted: titles, run names, review text and status descriptions are set by
// whoever opens a PR, edits a workflow or posts a review. Each goes into a code span with `|` and
// `\` escaped, so none can split a cell or render as a link (QA review 6103674627 on #18, SF3).
import { execFileSync } from 'node:child_process';
import { realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The QA reviewer posts from this account, and opens every review with this line (review-pr skill).
export const QA_LINE = 'Independent QA review';
export const isQaReview = (r, owner) =>
  r?.user?.login === owner && typeof r.body === 'string' && r.body.startsWith(QA_LINE);

// Untrusted text as a code span that cannot leave its table cell.
export function code(text) {
  const t = String(text ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/`/g, "'")
    .trim()
    .slice(0, 120)
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|');
  return t ? `\`${t}\`` : '';
}

// The verdict. The review-pr skill ends every review with exactly one of these lines; that line is
// the verdict and nothing else is. Reviews submitted before that form reached main (#11 to #19)
// have none: for them only (olderForm, decided by the time the review was submitted, never by its
// text) the last `Verdict` heading or `**Verdict` lead is read, and the cell says "older form".
const EXACT = /^Verdict: (pass|pass with conditions|fail)$/;
export const SKILL = '.claude/skills/review-pr/SKILL.md';
export function verdictOf(body, olderForm = false) {
  const lines = String(body ?? '')
    .split('\n')
    .map((l) => l.trim());
  const last = lines.filter(Boolean).pop() ?? '';
  const m = EXACT.exec(last);
  if (m) return m[1];
  if (!olderForm) return 'no verdict line';
  const leads = lines
    .map((l, i) => [l, i])
    .filter(([l]) => /^(#+\s*\**\s*Verdict\b|\*\*Verdict\b)/i.test(l));
  if (!leads.length) return 'no verdict line';
  const [line, at] = leads[leads.length - 1];
  const after = line.replace(/^[#*\s]*Verdict\W*/i, '');
  const text = after.replace(/[*_`]/g, '').trim()
    ? after
    : (lines.slice(at + 1).find(Boolean) ?? '');
  const word = /^\W*(pass with conditions|pass|fail)\b/i.exec(text.replace(/[*_`]/g, ''));
  return word ? `${word[1].toLowerCase()} (older form)` : 'no verdict line';
}

// One row of the table from the data GitHub gave for one pull request.
// formSince: when the exact form reached main (ISO time; null while it has not).
export function row({ repo, pull, reviews, statuses, runs, tree, qaSha, formSince = null }) {
  const verdict = (r) => verdictOf(r.body, !formSince || String(r.submitted_at) < formSince);
  const Q = `https://github.com/${repo}`;
  const head = pull.head.sha;
  const qa = statuses.find((s) => s.context === 'qa-review');
  const last = reviews[reviews.length - 1];
  const sha7 = (s) =>
    `\`${String(s)
      .slice(0, 7)
      .replace(/[^0-9a-f]/g, '')}\``;
  const folder = (p) => `[${code(p.split('/').pop())}](${Q}/tree/${qaSha}/${p})`;
  const archived = tree.filter((t) =>
    new RegExp(`^pr/${pull.number}/[0-9a-f]{7}/[a-z]+-[0-9TZ]+$`).test(t),
  );
  const ci = last
    ? tree.filter((t) => /^ci\/[^/]+\/[^/]+$/.test(t) && t.endsWith(last.commit_id.slice(0, 7)))
    : [];
  return [
    `[#${pull.number}](${Q}/pull/${pull.number}) ${code(pull.title)}`,
    pull.merged_at ? `merged ${sha7(pull.merge_commit_sha ?? '')}` : code(pull.state),
    last ? code(verdict(last)) : 'no review yet',
    last ? `${sha7(last.commit_id)}${last.commit_id !== head ? ` (head ${sha7(head)})` : ''}` : '',
    reviews
      .map(
        (r, i) =>
          `[${i + 1}: ${code(verdict(r))} at ${sha7(r.commit_id)}](${Q}/pull/${pull.number}#pullrequestreview-${Number(r.id)})`,
      )
      .join(', ') || '-',
    qa
      ? `${code(qa.state)}: ${code(qa.description)} (${code(qa.creator?.login ?? '?')}, ${code(qa.updated_at?.slice(0, 16))})`
      : 'not set',
    runs
      .map(
        (r) =>
          `[${code(`${r.name} ${r.conclusion ?? r.status}`)}](${Q}/actions/runs/${Number(r.id)})`,
      )
      .join(', ') || '-',
    [...archived, ...ci].map(folder).join(', ') || '-',
  ];
}

export function render(rows, now = new Date()) {
  return [
    '# QA log',
    '',
    `Generated by \`node scripts/qa/qa-log.mjs\` from GitHub on ${now.toISOString().slice(0, 16)}Z; do not edit by hand.`,
    'One row per pull request: its last QA verdict and the commit it reviewed, every review, the `qa-review` status of the head (set by the',
    'coordinator after the reviewer passes it, decision 11), the CI runs on the reviewed commit, and the kept logs on `qa-logs`.',
    `A review counts when its author is the QA account and it opens with "${QA_LINE}". The verdict is its last line, \`Verdict: pass\`,`,
    '`Verdict: pass with conditions` or `Verdict: fail`; "older form" marks a review written before that line was required.',
    '',
    '| PR | State | Verdict | Reviewed commit | Reviews | `qa-review` on the head | CI on the reviewed commit | Logs |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.join(' | ')} |`),
    '',
  ].join('\n');
}

// When the exact verdict line first reached main: the first-parent commit (a merge or a squash,
// so its time is the merge time) that added the line to the review skill. null while it has not.
export function formSince(cwd = process.cwd(), rev = 'HEAD') {
  const out = execFileSync(
    'git',
    [
      'log',
      '--first-parent',
      '--reverse',
      '--format=%cI',
      '-G',
      '^Verdict: pass with conditions$',
      rev,
      '--',
      SKILL,
    ],
    { cwd, encoding: 'utf8' },
  ).trim();
  return out ? new Date(out.split('\n')[0]).toISOString() : null;
}

function main() {
  const repo = process.env.GITHUB_REPOSITORY ?? 'KaneNguyen03/poke-life';
  const owner = process.env.QA_REVIEWER ?? repo.split('/')[0];
  const argv = process.argv.slice(2);
  const flag = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
  const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
  // Every item of a paginated list (one JSON object per line; gh 2.45 has no --slurp).
  const list = (path) =>
    gh(['api', '--paginate', path, '--jq', '.[] | tojson'])
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
  const one = (path) => JSON.parse(gh(['api', path]));
  const tryOne = (path, fallback) => {
    try {
      return one(path);
    } catch {
      return fallback;
    }
  };
  const from = Number(flag('from') ?? 11);
  const to = flag('to') ? Number(flag('to')) : Infinity;
  const pulls = list(`repos/${repo}/pulls?state=all&per_page=100`)
    .filter((p) => p.number >= from && p.number <= to)
    .sort((a, b) => a.number - b.number);
  const tree = tryOne(`repos/${repo}/git/trees/qa-logs?recursive=1`, { tree: [] }).tree.map(
    (t) => t.path,
  );
  const qaSha = tryOne(`repos/${repo}/branches/qa-logs`, { commit: { sha: 'qa-logs' } }).commit.sha;
  const since = formSince();
  const rows = pulls.map((pull) => {
    const reviews = list(`repos/${repo}/pulls/${pull.number}/reviews?per_page=100`).filter((r) =>
      isQaReview(r, owner),
    );
    const last = reviews[reviews.length - 1];
    return row({
      repo,
      pull,
      reviews,
      statuses: one(`repos/${repo}/commits/${pull.head.sha}/statuses?per_page=100`),
      runs: last
        ? one(`repos/${repo}/actions/runs?head_sha=${last.commit_id}&per_page=50`).workflow_runs
        : [],
      tree,
      qaSha,
      formSince: since,
    });
  });
  const md = render(rows);
  if (flag('write')) writeFileSync(flag('write'), md);
  else process.stdout.write(md);
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  main();
