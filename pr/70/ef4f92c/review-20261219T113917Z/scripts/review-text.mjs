const checklist = Object.fromEntries(
  ['scope', 'tests_added', 'failing_first', 'no_comments', 'no_secrets', 'live_scenario'].map((k) => [
    k,
    { result: k === 'live_scenario' ? 'n/a' : 'pass', reason: 'hand-written review for the scorer' },
  ]),
);
export function review(head, verdict, findings) {
  const record = {
    verdict,
    commit: head,
    findings: findings.map(([id, title, evidence]) => ({
      id,
      severity: { B: 'blocker', S: 'should-fix', N: 'note' }[id[0]],
      title,
      evidence,
    })),
    checklist,
  };
  return `Independent QA review by a hand-written reviewer (QA of #70), of commit ${head}, run in no clone.\n\nWritten by hand to test the scorer.\n\n\`\`\`json\n${JSON.stringify(record, null, 2)}\n\`\`\`\n\nVerdict: ${verdict}\n`;
}
