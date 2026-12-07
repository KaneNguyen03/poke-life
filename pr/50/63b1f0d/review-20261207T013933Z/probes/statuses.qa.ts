import type { Page } from '@playwright/test';
import { expect, test } from '../clone/e2e/fixtures';
import { locales, placeOrder, type OrderJson } from './helpers';

type Locale = 'en' | 'vi';
const OWNER_MAY_CANCEL: Record<string, boolean> = {
  AWAITING_PAYMENT: true,
  PLACED: true,
  PREPARING: false,
  OUT_FOR_DELIVERY: false,
  DELIVERED: false,
  CANCELLED: false,
};
const norm = (s: string | null | undefined) => (s ?? '').replace(/[  ]/g, ' ').trim();
const digits = (s: string) => Number(s.replace(/[^0-9]/g, ''));
const shopTime = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh', timeZoneName: 'short' }).format(new Date(iso));

async function setLocale(page: Page, locale: Locale) {
  await page.getByRole('banner').getByRole('button', { name: locale, exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
}

async function detailOf(page: Page) {
  const order = page.getByTestId('order');
  const texts = async (sel: string) => (await order.locator(sel).allInnerTexts()).map(norm);
  const one = async (name: string) => ((await order.locator(`[data-field="${name}"]`).count()) ? norm(await order.locator(`[data-field="${name}"]`).innerText()) : null);
  return {
    title: norm(await order.locator('h1').innerText()),
    status: await one('status'),
    cancel: await page.locator('[data-action="cancel"]').count(),
    payLinks: (await order.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).filter((h) => h?.startsWith('/pay/')),
    lines: await texts('[data-field="line"]'),
    subtotal: await one('subtotal'),
    delivery: await one('delivery'),
    total: await one('total'),
    kcal: await one('kcal'),
    payment: await one('payment'),
    paymentStatus: await one('payment-status'),
    contactName: await one('contact-name'),
    phone: await one('phone'),
    address: await one('address'),
    note: await one('note'),
    eventStatus: await texts('[data-field="event-status"]'),
    eventBy: await texts('[data-field="event-by"]'),
    eventReason: await texts('[data-field="event-reason"]'),
    eventAt: await texts('[data-field="event-at"]'),
    eventAtAttr: await order.locator('[data-field="event-at"]').evaluateAll((ts) => ts.map((t) => t.getAttribute('datetime'))),
  };
}

function expected(o: OrderJson, locale: Locale) {
  const t = locales[locale];
  const events = [...o.events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return {
    title: norm(t['order.title']?.replace('{number}', String(o.number))),
    status: t[`order.status.${o.status}`],
    cancel: OWNER_MAY_CANCEL[o.status] ? 1 : 0,
    payLinks: o.status === 'AWAITING_PAYMENT' ? [`/pay/${o.id}`] : [],
    lines: o.lines.map((l) => `${locale === 'vi' ? l.nameVi : l.nameEn} × ${String(l.quantity)}`),
    subtotal: o.subtotalVnd,
    delivery: o.deliveryFeeVnd,
    total: o.totalVnd,
    kcal: o.totalKcal,
    payment: t[`payment.${o.paymentMethod}`],
    paymentStatus: t[`order.paymentStatus.${o.paymentStatus}`],
    contactName: o.contactName,
    phone: o.phone,
    address: o.address,
    note: o.note,
    eventStatus: events.map((e) => t[`order.status.${e.to}`]),
    eventBy: events.map((e) => t[`order.by.${e.by}`]),
    eventReason: events.filter((e) => e.reason).map((e) => norm(t['order.reason']?.replace('{reason}', e.reason ?? ''))),
    eventAt: events.map((e) => norm(shopTime(e.at, locale))),
    eventAtAttr: events.map((e) => e.at),
  };
}

test('each of the six statuses, field by field against the API, in en and vi; and the history rows', async ({ page, shop }) => {
  await page.goto('/');
  await shop.startDemo();
  const { adminPost } = await shop.openAdminView();
  const move = async (id: string, ...steps: (string | [string, string])[]) => {
    for (const step of steps) {
      const [to, reason] = Array.isArray(step) ? step : [step, undefined];
      const r = await adminPost(`/api/v1/admin/orders/${id}/transition`, reason ? { to, reason } : { to });
      expect(r.status, `${id} -> ${to}`).toBe(200);
    }
  };
  const ids: Record<string, string> = {};
  ids.awaiting = await placeOrder(page, shop, 'card');
  ids.placed = await placeOrder(page, shop, 'cash', { name: 'Bảo Ngọc QA', phone: '0987654321', address: '22 Đường Lê Lợi, Quận 1', note: 'Ít cay, không hành' });
  ids.preparing = await placeOrder(page, shop, 'cash');
  await move(ids.preparing, 'PREPARING');
  ids.out = await placeOrder(page, shop, 'cash');
  await move(ids.out, 'PREPARING', 'OUT_FOR_DELIVERY');
  ids.delivered = await placeOrder(page, shop, 'cash');
  await move(ids.delivered, 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED');
  ids.adminCancelled = await placeOrder(page, shop, 'cash');
  await move(ids.adminCancelled, 'PREPARING', 'OUT_FOR_DELIVERY', ['CANCELLED', 'Delivery failed QA']);
  ids.paidCard = await placeOrder(page, shop, 'card');
  await shop.pay();
  await page.goto(`/orders/${ids.paidCard}`);
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByTestId('order')).toHaveAttribute('data-status', 'CANCELLED');

  const mismatches: unknown[] = [];
  const table: unknown[] = [];
  for (const locale of ['en', 'vi'] as const) {
    await page.goto('/orders');
    await setLocale(page, locale);
    const api = (await shop.customerGet('/api/v1/orders')).body as OrderJson[];
    const rows = await page.getByTestId('orders').locator('li').evaluateAll((lis) =>
      lis.map((li) => ({
        id: li.getAttribute('data-order-id'),
        cells: [...li.querySelectorAll('[data-field]')].map((el) => [el.getAttribute('data-field'), (el as HTMLElement).innerText]),
        pay: [...li.querySelectorAll('a')].map((a) => a.getAttribute('href')).filter((h) => h?.startsWith('/pay/')),
      })),
    );
    const t = locales[locale];
    const wantRows = api.map((o) => ({
      id: o.id,
      cells: [['number', `#${String(o.number)}`], ['time', norm(shopTime(o.createdAt, locale))], ['status', t[`order.status.${o.status}`]], ['total', String(o.totalVnd)], ['payment-status', t[`order.paymentStatus.${o.paymentStatus}`]]],
      pay: o.status === 'AWAITING_PAYMENT' ? [`/pay/${o.id}`] : [],
    }));
    const gotRows = rows.map((r) => ({ id: r.id, cells: r.cells.map(([k, v]) => [k, k === 'total' ? String(digits(v ?? '')) : norm(v)]), pay: r.pay }));
    if (JSON.stringify(gotRows) !== JSON.stringify(wantRows)) mismatches.push({ locale, page: '/orders', gotRows, wantRows });
    table.push({ locale, page: '/orders', rows: gotRows.map((r) => r.cells.map((c) => c[1]).join(' | ') + (r.pay.length ? ' | Pay link' : '')) });

    for (const [label, id] of Object.entries(ids)) {
      await page.goto(`/orders/${id}`);
      await expect(page.getByTestId('order')).toHaveAttribute('data-order-id', id);
      const o = (await shop.customerGet(`/api/v1/orders/${id}`)).body as OrderJson;
      const got = await detailOf(page);
      const want = expected(o, locale);
      const gotN = { ...got, subtotal: digits(got.subtotal ?? ''), delivery: digits(got.delivery ?? ''), total: digits(got.total ?? ''), kcal: digits(got.kcal ?? '') };
      for (const key of Object.keys(want) as (keyof typeof want)[])
        if (JSON.stringify(gotN[key]) !== JSON.stringify(want[key])) mismatches.push({ locale, label, key, got: gotN[key], want: want[key] });
      table.push({ locale, label, apiStatus: o.status, apiPayment: o.paymentStatus, status: got.status, cancel: got.cancel, pay: got.payLinks.length, paymentStatus: got.paymentStatus, timeline: got.eventStatus.map((s, i) => `${s} ${got.eventBy[i] ?? ''} @ ${got.eventAt[i] ?? ''}`), reason: got.eventReason });
    }
  }
  await setLocale(page, 'en');
  console.log(JSON.stringify({ probe: 'statuses', table }, null, 1));
  console.log(JSON.stringify({ probe: 'statuses-mismatches', mismatches }, null, 1));
  expect(mismatches).toEqual([]);
});
