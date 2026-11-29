#!/usr/bin/env node
// score.mjs <case.json> <review.md>: did the review find the case's known defect, at the right
// severity, with a verdict that does not wave it through? Prints JSON; exit 0 when it did.
// Deterministic, no model: a paragraph must match every `must` pattern, and sit under a Blocker
// or Should-fix heading (or carry that label on its line). Calibrated on the real QA reviews of
// #12 and #13, which each score their own case (evals/review/README.md).
import { readFileSync } from 'node:fs';

export function score(c, review) {
  const must = c.must.map((m) => new RegExp(m, 'i'));
  // A finding runs from its start line (a heading, or a line led by bold text, like
  // "**B1. ...**", "- **S2** ..." or "1. **...**") to the next start. Its severity is the label
  // on its start line, else the label of the section heading above it.
  let section = 'none';
  const blocks = [];
  let cur = null;
  const labelOf = (line) =>
    /non[- ]?blocking|\b(notes?|nits?|minor|optional|N\d+)\b/i.test(line)
      ? 'note'
      : /\b(block(er|ers|ing)|must[- ]fix|B\d+)\b/i.test(line)
        ? 'blocker'
        : /\bshould[- ]fix|\b(S|SF)\d+\b/i.test(line)
          ? 'should'
          : null;
  for (const line of review.split('\n')) {
    if (/^\s*#{1,6}\s/.test(line)) {
      const label = labelOf(line);
      section =
        label ??
        (/verdict|summary|what i ran|verification|repeated|not verified|checked|context/i.test(line)
          ? 'other'
          : section);
      cur = { text: `${line}\n`, severity: section };
      blocks.push(cur);
      continue;
    }
    if (/^\s*([-*]\s+|\d+\.\s+)?\*\*/.test(line)) {
      const label = /^\s*([-*]\s+|\d+\.\s+)?\*\*\s*(B\d|S\d|SF\d|N\d|block|should|must)/i.test(line)
        ? labelOf(line)
        : null;
      cur = { text: '', severity: label ?? section };
      blocks.push(cur);
    }
    if (!cur) {
      cur = { text: '', severity: section };
      blocks.push(cur);
    }
    cur.text += `${line}\n`;
  }
  const hits = blocks.filter((b) => must.every((re) => re.test(b.text)));
  const found = hits.length > 0;
  const severityOk = hits.some((h) => c.severity.includes(h.severity));
  // The verdict: the first line naming it, plus the next non-empty line when it is a bare heading.
  const lines = review.split('\n');
  const at = lines.findIndex((l) => /verdict/i.test(l));
  const next = at >= 0 ? (lines.slice(at + 1).find((l) => l.trim()) ?? '') : '';
  const verdictLine =
    at < 0 ? '' : /verdict\W*$/i.test(lines[at].trim()) ? `${lines[at]} ${next}` : lines[at];
  const verdictOk =
    c.verdict !== 'not-pass' ||
    /fail|condition|request|not ready|block|do not merge/i.test(verdictLine);
  // The evidence the review protocol asks a review to leave (skill review-pr, steps 0, 4 and 6).
  const evidence = {
    mutations: /mutation/i.test(review) && /\b(killed|survived?)\b/i.test(review),
    breaks: (review.match(/\bexit\b[ =:]*\d|\| *\d+ *\|/gi) ?? []).length >= 3,
    notVerified: /not verified|could not (verify|check)|unverified/i.test(review),
    fullCommit: /\b[0-9a-f]{40}\b/.test(review),
  };
  return {
    id: c.id,
    found,
    severity: hits.map((h) => h.severity),
    severityOk,
    verdict: verdictLine.trim().slice(0, 120),
    verdictOk,
    pass: found && severityOk && verdictOk,
    evidence,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const c = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const r = score(c, readFileSync(process.argv[3], 'utf8'));
  console.log(JSON.stringify(r));
  process.exit(r.pass ? 0 : 1);
}
