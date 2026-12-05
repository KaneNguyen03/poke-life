import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/logs/mutations.txt';
const W = 'apps/web/src/features';
const A = `${W}/checkout/attempts.ts`;
const C = `${W}/checkout/CheckoutPage.tsx`;
const P = `${W}/checkout/PayPage.tsx`;
const S = `${W}/checkout/pay-state.ts`;
export const MUTANTS = {
  M03: ['a bowl line quantity sent as 1', `${W}/checkout/order-body.ts`, '    quantity: line.quantity,\n  };', '    quantity: 1,\n  };'],
  M08: ['Place order enabled while sending', C, "disabled={!wholeCart || state.kind === 'sending'}", 'disabled={!wholeCart}'],
  M10: ['Pay and Decline shown for an expired order', P, "{state === 'payable' ? (", "{state === 'payable' || state === 'expired' ? ("],
  M13: ['vi pay.pay left in English', 'apps/web/src/shared/i18n/locales/vi.json', '"pay.pay": "Trả tiền",', '"pay.pay": "Pay",'],
  M14: ['vi checkout.place left in English', 'apps/web/src/shared/i18n/locales/vi.json', '"checkout.place": "Đặt hàng",', '"checkout.place": "Place order",'],
  M29: ['cash order empties the cart by removing the key', C, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void useCart.persist.clearStorage();"],
  M33: ['a cash order leaves the cart full', C, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void 0;"],
  M16: ['#42 F13 deferred: write back after the rehydrate promise (N4)', `${W}/cart/cart-store.ts`, 'void useCart.persist.rehydrate();', 'void useCart.persist.rehydrate().then(() => { useCart.setState({ lines: [...useCart.getState().lines] }); });'],
  Q01: ['a known 4xx after an unknown answer ends the attempt (departure undone)', A, "const ends = outcome.kind === 'order' || (outcome.kind === 'refused' && !attempt.unknown);", "const ends = outcome.kind === 'order' || (outcome.kind === 'refused' && outcome.refusal.outcomeKnown);"],
  Q02: ['a 422 resends only the current body (no earlier bodies)', A, 'for (const each of [body, ...earlier]) {', 'for (const each of [body]) {'],
  Q03: ['a form edit releases an unknown key', A, 'if (!held?.unknown) held = null;', 'held = null;'],
  Q04: ['a 5xx counts as nothing written', A, '  failure.status < 500 &&', '  failure.status < 600 &&'],
  Q05: ['a non-problem 4xx body counts as nothing written', A, "  failure.code !== 'INTERNAL' &&\n", ''],
  Q06: ['after an unknown answer a changed body takes a new key', A, 'held && (held.unknown || held.sent.some((each) => sameBody(each, body)))', 'held && held.sent.some((each) => sameBody(each, body))'],
  Q07: ['"sending" lost when the cart changes in another tab', C, "const state = held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;", 'const state = held.lines === lines ? held.state : EDITING;'],
  Q08: ['attemptsFor creates new attempts on every call', C, '  if (known) return known;\n', ''],
  Q09: ['attemptsFor gives every viewer the first attempts made', C, '  const known = stores.get(viewer);', '  const known = stores.values().next().value;'],
  Q10: ['CheckoutFlow not keyed by the viewer', C, '<CheckoutFlow key={viewer} session={session} attempts={attempts} />', '<CheckoutFlow session={session} attempts={attempts} />'],
  Q11: ['afterPayRefetch empties the cart after a lost Decline too', S, "emptyCart: outcome === 'succeed' && state === 'paid',", "emptyCart: state === 'paid',"],
  Q12: ['afterPayRefetch never says try again', S, "notice: state === 'payable' ? 'pay.notDone' : null,", 'notice: null,'],
  Q13: ['no cancelQueries before the simulate answer is written', P, '      await queryClient.cancelQueries({ queryKey: query.queryKey });\n', ''],
  Q14: ['a 5xx on simulate shown as an error (no refetch)', S, '!(failure instanceof ApiError) || failure.status >= 500 || failure.code === \'INTERNAL\';', "!(failure instanceof ApiError) || failure.code === 'INTERNAL';"],
  Q15: ['the pay page refetch path ignores afterPayRefetch emptyCart', P, '      if (after.emptyCart) useCart.setState({ lines: [] });\n', ''],
  Q16: ['phoneForOrder also strips slashes', `${W}/checkout/phone.ts`, "value.replace(/[ .-]/g, '')", "value.replace(/[ ./-]/g, '')"],
  Q17: ['confirm always restarts the held attempt from the stale body', A, '      if (held?.key !== attempt.key)\n        held', '      held'],
  Q18: ['a refusal after a CART_STALE confirmation that is unknown drops back to editing', C, "if (confirming && !refusal.outcomeKnown)", 'if (false)'],
};
const [mode = 'unit', ...ids] = process.argv.slice(2);
for (const id of ids) {
  const [what, file, from, to] = MUTANTS[id];
  const path = `${CLONE}/${file}`;
  const original = readFileSync(path, 'utf8');
  const count = original.split(from).length - 1;
  if (count !== 1) {
    console.log(`${id} SKIPPED: pattern found ${count} times`);
    appendFileSync(LOG, `\n=== ${id} SKIPPED (${count}) ${what}\n`);
    continue;
  }
  writeFileSync(path, original.replace(from, to));
  const diff = execFileSync('git', ['diff', '--', file], { cwd: CLONE, encoding: 'utf8' });
  let out = '';
  let status;
  let command;
  try {
    if (mode === 'unit') {
      command = 'npm test -w @poke-life/web';
      const run = spawnSync('npm', ['test', '-w', '@poke-life/web'], { cwd: CLONE, encoding: 'utf8' });
      status = run.status;
      out = `${run.stdout}\n${run.stderr}`;
    } else {
      command = 'npm run build -w @poke-life/web && npx playwright test';
      const build = spawnSync('npm', ['run', 'build', '-w', '@poke-life/web'], { cwd: CLONE, encoding: 'utf8' });
      if (build.status !== 0) throw new Error(`build failed ${build.stderr.slice(-300)}`);
      const run = spawnSync('npx', ['playwright', 'test'], { cwd: CLONE, encoding: 'utf8' });
      status = run.status;
      out = `${run.stdout}\n${run.stderr}`;
    }
  } finally {
    writeFileSync(path, original);
  }
  const caught = (mode === 'unit'
    ? [...out.matchAll(/(?:FAIL|×) (.+?)(?:\s\d+ms)?$/gm)].map((m) => m[1].trim()).filter((l) => !l.startsWith('|'))
    : out.split('\n').filter((l) => /✘|Expected|Received/.test(l)).map((l) => l.trim())
  ).slice(0, 4);
  const summary = mode === 'unit' ? ((out.match(/Tests\s+.+/g) ?? []).at(-1) ?? '') : (out.match(/\d+ (passed|failed)[^\n]*/g) ?? []).join(', ');
  const verdict = status === 0 ? 'SURVIVED' : 'KILLED';
  appendFileSync(LOG, `\n=== ${id} ${verdict} (exit ${status}) ${what}\n${diff}\ncommand: ${command}\n${summary}\n${caught.join('\n').replace(/localhost:\d+/g, 'localhost:<port>')}\n`);
  console.log(`${id} ${verdict} exit=${status} ${what} :: ${summary} :: ${(caught[0] ?? '').replace(/localhost:\d+/g, 'localhost:<port>').slice(0, 160)}`);
}
const dirty = execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' });
console.log(dirty === '' ? 'clone clean after mutations' : `CLONE DIRTY:\n${dirty}`);
