import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const CLONE = '<scratch>/clone';
const LOG = '<scratch>/logs/mutations.txt';
const W = 'apps/web/src/features';
const M = [
  ['M01', 'CUSTOM_BOWL line sent without its last selection', `${W}/checkout/order-body.ts`, 'selection: line.selection.map(', 'selection: line.selection.slice(0, -1).map('],
  ['M02', 'quantity of a product line dropped (sent as 1)', `${W}/checkout/order-body.ts`, "return { kind: 'PRODUCT', productId: line.productId, quantity: line.quantity };", "return { kind: 'PRODUCT', productId: line.productId, quantity: 1 };"],
  ['M03', 'quantity of a bowl line dropped (sent as 1)', `${W}/checkout/order-body.ts`, '    quantity: line.quantity,\n  };', '    quantity: 1,\n  };'],
  ['M04', 'delivery fee added twice', `${W}/checkout/order-body.ts`, 'totalVnd: subtotalVnd + DELIVERY_FEE_VND,', 'totalVnd: subtotalVnd + 2 * DELIVERY_FEE_VND,'],
  ['M05', 'fee left out of expectedTotalVnd', `${W}/checkout/order-body.ts`, 'expectedTotalVnd: totals.totalVnd,', 'expectedTotalVnd: totals.subtotalVnd,'],
  ['M06', 'new key on a resend of the unchanged body (network failure)', `${W}/checkout/attempts.ts`, "return { code: null, message: 'errors.generic', catalogChanged: false, sameAttempt: true };", "return { code: null, message: 'errors.generic', catalogChanged: false, sameAttempt: false };"],
  ['M07', 'key kept after a returned order', `${W}/checkout/attempts.ts`, '      const order = await post(attempt.key, body);\n      release(attempt);', '      const order = await post(attempt.key, body);'],
  ['M08', '"Place order" enabled while a request is in flight', `${W}/checkout/CheckoutPage.tsx`, "disabled={!wholeCart || state.kind === 'sending'}", 'disabled={!wholeCart}'],
  ['M09', 'cart emptied when a card order is created, before it is paid', `${W}/checkout/CheckoutPage.tsx`, "      await navigate(next.path);\n      if (next.kind === 'placed') useCart.setState({ lines: [] });", '      await navigate(next.path);\n      useCart.setState({ lines: [] });'],
  ['M10', 'pay page shows Pay for an expired order', `${W}/checkout/PayPage.tsx`, "{state === 'payable' ? (", "{state === 'payable' || state === 'expired' ? ("],
  ['M11', 'a 503 on Pay shown as an error (no refetch)', `${W}/checkout/pay-state.ts`, "['ORDER_INVALID_TRANSITION', 'ORDER_CONFLICT', 'UNAVAILABLE']", "['ORDER_INVALID_TRANSITION', 'ORDER_CONFLICT']"],
  ['M12', 'sandbox pre-fill shown to a real account', `${W}/checkout/CheckoutPage.tsx`, 'if (user.sandboxId !== null)', 'if (user.sandboxId !== undefined)'],
  ['M13', 'a vi string left in English (pay.pay)', 'apps/web/src/shared/i18n/locales/vi.json', '"pay.pay": "Trả tiền",', '"pay.pay": "Pay",'],
  ['M14', 'a vi string left in English (checkout.place)', 'apps/web/src/shared/i18n/locales/vi.json', '"checkout.place": "Đặt hàng",', '"checkout.place": "Place order",'],
  ['M15', '#42 F1: the cap counts quantities', `${W}/cart/cart-store.ts`, 'return lines.length < MAX_ORDER_LINES ||', 'return cartCount(lines) < MAX_ORDER_LINES ||'],
  ['M16', '#42 F13: a rehydrate writes back', `${W}/cart/cart-store.ts`, 'void useCart.persist.rehydrate();', 'void useCart.persist.rehydrate().then(() => { useCart.setState({ lines: [...useCart.getState().lines] }); });'],
  ['M17', '#42 S1 undone: a missing key reads as null', `${W}/cart/cart-store.ts`, "if (raw === null) return { state: { lines: [] }, version: CART_VERSION };", 'if (raw === null) return null;'],
  ['M18', '#42 S1 undone: clear() (key null) not followed', `${W}/cart/cart-store.ts`, ' || event.key === null) void', ') void'],
  ['M19', '422 on the confirmation resent under a new key', `${W}/checkout/attempts.ts`, '        return send(attempt, attempt.body);', "        return send({ ...attempt, key: newKey() }, attempt.body);"],
  ['M20', '422 on the confirmation shown as an error (no resend)', `${W}/checkout/attempts.ts`, "      if (outcome.kind === 'refused' && outcome.refusal.code === 'IDEMPOTENCY_KEY_REUSED')\n        return send(attempt, attempt.body);\n", ''],
  ['M21', 'an unpaid card order routed to the confirmation', `${W}/checkout/attempts.ts`, "if (order.status === 'AWAITING_PAYMENT') return", "if (order.status === 'PREPARING') return"],
  ['M22', 'confirmation shows an AWAITING_PAYMENT order as placed', `${W}/orders/OrderPlacedPage.tsx`, ") : order.status === 'AWAITING_PAYMENT' ? (", ") : order.status === 'DELIVERED' ? ("],
  ['M23', 'phone rule accepts a 02x landline', `${W}/checkout/phone.ts`, '[35789]', '[235789]'],
  ['M24', 'a line that does not quote is left out silently (wholeCart stays true)', `${W}/checkout/order-body.ts`, '    if (!quote.ok) {\n      wholeCart = false;\n      continue;\n    }', '    if (!quote.ok) continue;'],
  ['M25', 'the body drops a line that does not quote and sends the rest', `${W}/checkout/order-body.ts`, "  if (!totals.wholeCart) return { ok: false, issues: ['lines'] };", ''],
  ['M26', 'order cache keyed without the viewer', `${W}/orders/OrderPlacedPage.tsx`, "queryKey: ['order', viewer, orderId],", "queryKey: ['order', orderId],"],
  ['M27', 'decline empties the cart (pay page clears on any answer)', `${W}/checkout/PayPage.tsx`, "      if (next.kind === 'placed') {\n        await navigate(next.path);\n        useCart.setState({ lines: [] });\n      }", "      useCart.setState({ lines: [] });\n      if (next.kind === 'placed') await navigate(next.path);"],
  ['M28', 'a CART_STALE confirmation without the server total (keeps the old expected total)', `${W}/checkout/attempts.ts`, '{ ...attempt.body, expectedTotalVnd: totals.totalVnd }', '{ ...attempt.body }'],
  ['M29', 'checkout empties the cart by removing the storage key', `${W}/checkout/CheckoutPage.tsx`, "if (next.kind === 'placed') useCart.setState({ lines: [] });", "if (next.kind === 'placed') void useCart.persist.clearStorage();"],
  ['M30', 'a 500 INTERNAL keeps the key (CodeRabbit fix applied) - control', `${W}/checkout/attempts.ts`, '    sameAttempt: false,', "    sameAttempt: failure.code === 'INTERNAL',"],
  ['M31', '#42 F6: reading stops at the first invalid line', `${W}/cart/cart-store.ts`, '    if (!line) continue;', '    if (!line) break;'],
  ['M32', '#42 F13 (sync form): the listener writes back right after the rehydrate', `${W}/cart/cart-store.ts`, 'void useCart.persist.rehydrate();', '{ void useCart.persist.rehydrate(); useCart.setState({ lines: [...useCart.getState().lines] }); }'],
];
const only = process.argv.slice(2);
const command = ['npm', ['test', '-w', '@poke-life/web']];
for (const [id, what, file, from, to] of M) {
  if (only.length && !only.includes(id)) continue;
  const path = `${CLONE}/${file}`;
  const original = readFileSync(path, 'utf8');
  const count = original.split(from).length - 1;
  if (count !== 1) {
    appendFileSync(LOG, `${id} SKIPPED: pattern found ${count} times in ${file}\n`);
    console.log(`${id} SKIPPED (${count})`);
    continue;
  }
  writeFileSync(path, original.replace(from, to));
  const diff = execFileSync('git', ['diff', '--', file], { cwd: CLONE, encoding: 'utf8' });
  const run = spawnSync(command[0], command[1], { cwd: CLONE, encoding: 'utf8' });
  writeFileSync(path, original);
  const out = `${run.stdout}\n${run.stderr}`;
  const failedTests = [...out.matchAll(/(?:FAIL|×) (.+?)(?:\s\d+ms)?$/gm)].map((m) => m[1].trim()).filter((l) => !l.startsWith('|')).slice(0, 4);
  const summary = (out.match(/Tests\s+.+/g) ?? []).at(-1) ?? '';
  const verdict = run.status === 0 ? 'SURVIVED' : 'KILLED';
  appendFileSync(LOG, `\n=== ${id} ${verdict} (exit ${run.status}) ${what}\n${diff}\ncommand: npm test -w @poke-life/web\n${summary}\n${failedTests.join('\n')}\n`);
  console.log(`${id} ${verdict} exit=${run.status} ${what} :: ${summary} :: ${failedTests[0] ?? ''}`);
}
const dirty = execFileSync('git', ['status', '--short'], { cwd: CLONE, encoding: 'utf8' });
console.log(dirty === '' ? 'clone clean after mutations' : `CLONE DIRTY:\n${dirty}`);
