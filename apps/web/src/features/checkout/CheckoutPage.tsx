import {
  IDEMPOTENCY_KEY_HEADER,
  orderSchema,
  type MeResponse,
  type PaymentMethodView,
} from '@poke-life/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { panelClass, priceClass } from '../../shared/ui/classes.js';
import { buttonClass, Field } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { AuthForm, formText } from '../auth/AuthForm.js';
import { useSession } from '../auth/session.js';
import { ingredientsQuery } from '../bowl-builder/BowlBuilderPage.js';
import { localName } from '../bowl-builder/violations.js';
import { quoteLine, type Catalog } from '../cart/CartPage.js';
import { lineKey, useCart, type CartLine } from '../cart/cart-store.js';
import { DemoEntry } from '../orders/SignInFirst.js';
import { menuQuery } from '../menu/MenuPage.js';
import { ERROR_LINE, viewerOf } from '../orders/OrderPlacedPage.js';
import {
  createAttempts,
  destinationOf,
  type Attempts,
  type Outcome,
  type PostOrder,
  type Stale,
} from './attempts.js';
import { Choice, TextArea } from './fields.js';
import {
  checkoutBody,
  checkoutTotals,
  type BodyIssue,
  type CheckoutTotals,
  type ContactField,
  type ContactInput,
} from './order-body.js';

export const SANDBOX_PHONE = '0900 000 000';
export const SANDBOX_ADDRESS = '1 Demo Street, District 1, Ho Chi Minh City';
const PAYMENT_METHODS: readonly PaymentMethodView[] = ['CASH_ON_DELIVERY', 'SIMULATED_CARD'];
const AMOUNT = 'pl-4 text-right whitespace-nowrap tabular-nums';
const TOTAL_ROW = 'mt-1 border-t border-line pt-3';

export type CheckoutState =
  | { kind: 'editing'; issues: readonly BodyIssue[]; notice: MessageKey | null; toCart: boolean }
  | { kind: 'sending' }
  | ({ kind: 'stale'; notice: MessageKey | null } & Stale);

export const EDITING: Extract<CheckoutState, { kind: 'editing' }> = {
  kind: 'editing',
  issues: [],
  notice: null,
  toCart: false,
};

interface ContactDefaults {
  contactName: string;
  phone: string;
  address: string;
  sandbox: boolean;
}

export function contactDefaults(user: MeResponse): ContactDefaults {
  if (user.sandboxId !== null)
    return {
      contactName: user.name,
      phone: SANDBOX_PHONE,
      address: SANDBOX_ADDRESS,
      sandbox: true,
    };
  return { contactName: user.name, phone: user.phone ?? '', address: '', sandbox: false };
}

function contactOf(form: FormData): ContactInput {
  return {
    paymentMethod: formText(form, 'paymentMethod'),
    contactName: formText(form, 'contactName'),
    phone: formText(form, 'phone'),
    address: formText(form, 'address'),
    note: formText(form, 'note'),
  };
}

function CartLink() {
  const { t } = useI18n();
  return (
    <Link className="font-semibold text-brand-strong underline" to="/cart">
      {t('checkout.toCart')}
    </Link>
  );
}

function OrderSummary({
  lines,
  catalog,
  totals,
}: {
  lines: readonly CartLine[];
  catalog: Catalog;
  totals: CheckoutTotals;
}) {
  const { t, locale } = useI18n();
  const nameOf = (line: CartLine) => {
    if (line.kind === 'CUSTOM_BOWL') return t('cart.customBowl');
    const product = catalog.products.find((each) => each.id === line.productId);
    return product ? localName(product, locale) : t('cart.removedItem');
  };
  return (
    <aside className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-(--shadow-lg) lg:sticky lg:top-6 lg:p-7">
      <h2 className="text-xl">{t('checkout.summary')}</h2>
      <ul>
        {lines.map((line) => {
          const quote = quoteLine(line, catalog);
          return (
            <li
              key={lineKey(line)}
              className="flex items-baseline justify-between gap-4 border-b border-line py-3"
            >
              <span className="min-w-0">
                {nameOf(line)} × {line.quantity}
              </span>
              <span
                className={`whitespace-nowrap tabular-nums ${quote.ok ? '' : 'text-sm text-danger'}`}
              >
                {quote.ok ? formatVnd(quote.priceVnd * line.quantity, locale) : t('cart.excluded')}
              </span>
            </li>
          );
        })}
      </ul>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-2">
        <dt className="text-muted">{t('cart.subtotal')}</dt>
        <dd className={AMOUNT}>{formatVnd(totals.subtotalVnd, locale)}</dd>
        <dt className="text-muted">{t('checkout.deliveryFee')}</dt>
        <dd className={AMOUNT}>{formatVnd(totals.deliveryFeeVnd, locale)}</dd>
        <dt className={`${TOTAL_ROW} font-display text-xl font-semibold`}>{t('checkout.total')}</dt>
        <dd data-testid="checkout-total" className={`${TOTAL_ROW} pl-4 text-right ${priceClass()}`}>
          {formatVnd(totals.totalVnd, locale)}
        </dd>
        <dt className="text-muted">{t('checkout.kcal')}</dt>
        <dd data-field="kcal" className={AMOUNT}>
          {formatKcal(totals.totalKcal, locale)}
        </dd>
      </dl>
      {totals.wholeCart ? null : (
        <p role="alert" data-field="cart-problem" className={ERROR_LINE}>
          {t('checkout.cartProblem')} <CartLink />
        </p>
      )}
    </aside>
  );
}

interface FormProps {
  defaults: ContactDefaults;
  state: CheckoutState;
  wholeCart: boolean;
  onPlace: (form: FormData) => void;
  onConfirm: (stale: Stale) => void;
  onFormChange: () => void;
}

function ContactForm({ defaults, state, wholeCart, onPlace, onConfirm, onFormChange }: FormProps) {
  const { t, locale } = useI18n();
  const issues = state.kind === 'editing' ? state.issues : [];
  const hint = (field: ContactField, otherwise = '') =>
    issues.includes(field) ? t(`checkout.invalid.${field}`) : otherwise;
  const notice = state.kind === 'sending' ? null : state.notice;
  return (
    <form
      data-testid="checkout-form"
      className="flex flex-col gap-5 rounded-xl bg-surface p-5 shadow-(--shadow-md) lg:p-7"
      onChange={onFormChange}
      onSubmit={(event) => {
        event.preventDefault();
        onPlace(new FormData(event.currentTarget));
      }}
    >
      <h2 className="text-xl">{t('checkout.contact')}</h2>
      {defaults.sandbox ? (
        <p
          data-testid="sandbox-notice"
          className={`${iconClass('info')} flex items-start gap-2 rounded-md bg-surface-muted px-4 py-3 text-sm`}
        >
          {t('checkout.sandboxNotice')}
        </p>
      ) : null}
      <fieldset disabled={state.kind === 'sending'} className="flex min-w-0 flex-col gap-4">
        <Field
          label={t('checkout.name')}
          name="contactName"
          autoComplete="name"
          defaultValue={defaults.contactName}
          aria-invalid={issues.includes('contactName')}
          hint={hint('contactName')}
          required
        />
        <Field
          label={t('checkout.phone')}
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={defaults.phone}
          aria-invalid={issues.includes('phone')}
          hint={hint('phone', t('checkout.phoneHint'))}
          required
        />
        <Field
          label={t('checkout.address')}
          name="address"
          autoComplete="street-address"
          defaultValue={defaults.address}
          aria-invalid={issues.includes('address')}
          hint={hint('address')}
          required
        />
        <TextArea
          label={t('checkout.note')}
          name="note"
          hint={hint('note')}
          invalid={issues.includes('note')}
        />
        <Choice
          legend={t('checkout.payment')}
          name="paymentMethod"
          initial="CASH_ON_DELIVERY"
          options={PAYMENT_METHODS.map((method) => ({
            value: method,
            label: t(`payment.${method}`),
            note: t(`checkout.paymentNote.${method}`),
          }))}
        />
      </fieldset>
      {state.kind === 'stale' ? (
        <div
          data-testid="cart-stale"
          role="alert"
          className="flex flex-col items-start gap-3 rounded-md bg-highlight p-4"
        >
          <p>
            {t('checkout.stale')}{' '}
            <strong data-field="new-total">{formatVnd(state.totals.totalVnd, locale)}</strong>
          </p>
          <button
            type="button"
            data-action="confirm"
            className={buttonClass()}
            onClick={() => {
              onConfirm(state);
            }}
          >
            {t('checkout.confirm')}
          </button>
        </div>
      ) : (
        <button
          type="submit"
          data-action="place-order"
          className={`${buttonClass()} w-full sm:w-auto sm:self-start`}
          disabled={!wholeCart || state.kind === 'sending'}
        >
          {t(state.kind === 'sending' ? 'checkout.placing' : 'checkout.place')}
        </button>
      )}
      {notice ? (
        <p role="alert" className={ERROR_LINE}>
          {t(notice)} {state.kind === 'editing' && state.toCart ? <CartLink /> : null}
        </p>
      ) : null}
    </form>
  );
}

export function EmptyCheckout() {
  const { t } = useI18n();
  return (
    <div
      className={`${panelClass} flex max-w-(--container-prose) flex-col items-start gap-4 p-5 lg:p-7`}
    >
      <p>{t('cart.empty')}</p>
      <Link className={`${buttonClass()} ${iconClass('arrow', 'after')}`} to="/build">
        {t('nav.build')}
      </Link>
    </div>
  );
}

export interface CheckoutViewProps extends Omit<FormProps, 'defaults' | 'wholeCart'> {
  lines: readonly CartLine[];
  catalog: Catalog;
  session: SessionState;
  onSignIn: (form: FormData) => Promise<void>;
}

export function CheckoutView({ lines, catalog, session, onSignIn, ...form }: CheckoutViewProps) {
  const { t } = useI18n();
  const totals = checkoutTotals(lines, catalog);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-6">
        {session.status === 'unknown' ? (
          <p className="min-h-svh text-muted">{t('session.loading')}</p>
        ) : session.status === 'signed-out' ? (
          <>
            <p className="max-w-(--container-prose) text-muted">{t('checkout.signInIntro')}</p>
            <DemoEntry session={session} />
            <AuthForm
              title="auth.customerTitle"
              submit="auth.submitSignIn"
              onSubmit={onSignIn}
              besideDemo
            >
              <Field label={t('auth.email')} name="email" type="email" autoComplete="username" />
              <Field
                label={t('auth.password')}
                name="password"
                type="password"
                autoComplete="current-password"
              />
            </AuthForm>
          </>
        ) : (
          <ContactForm
            key={session.user.id}
            defaults={contactDefaults(session.user)}
            wholeCart={totals.wholeCart}
            {...form}
          />
        )}
      </div>
      <OrderSummary lines={lines} catalog={catalog} totals={totals} />
    </div>
  );
}

const postOrder =
  (client: ApiClient): PostOrder =>
  (key, body) =>
    client.request('/orders', orderSchema, {
      method: 'POST',
      headers: { [IDEMPOTENCY_KEY_HEADER]: key },
      body: JSON.stringify(body),
    });

export function shownState(
  held: { lines: readonly CartLine[]; state: CheckoutState },
  lines: readonly CartLine[],
): CheckoutState {
  return held.state.kind === 'sending' || held.lines === lines ? held.state : EDITING;
}

export function attemptsFor(
  stores: Map<string, Attempts>,
  viewer: string,
  create: () => Attempts,
): Attempts {
  const known = stores.get(viewer);
  if (known) return known;
  const created = create();
  stores.set(viewer, created);
  return created;
}

export function CheckoutPage() {
  const customer = clientFor('customer');
  const session = useSession(customer);
  const viewer = viewerOf(session);
  const [stores] = useState(() => new Map<string, Attempts>());
  const attempts = attemptsFor(stores, viewer, () =>
    createAttempts(postOrder(customer), () => crypto.randomUUID()),
  );
  return <CheckoutFlow key={viewer} session={session} attempts={attempts} />;
}

function CheckoutFlow({ session, attempts }: { session: SessionState; attempts: Attempts }) {
  const { t } = useI18n();
  const customer = clientFor('customer');
  const lines = useCart((state) => state.lines);
  const ingredients = useQuery(ingredientsQuery(customer));
  const products = useQuery(menuQuery(customer));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [held, setHeld] = useState<{ lines: readonly CartLine[]; state: CheckoutState }>({
    lines,
    state: EDITING,
  });
  const state = shownState(held, lines);
  const show = (next: CheckoutState) => {
    setHeld({ lines, state: next });
  };
  const refreshCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: ingredientsQuery(customer).queryKey });
    void queryClient.invalidateQueries({ queryKey: menuQuery(customer).queryKey });
  };

  const settle = async (outcome: Outcome, confirming: Stale | null) => {
    if (outcome.kind === 'order') {
      const next = destinationOf(outcome.order);
      if (next.kind === 'cancelled') {
        show({ ...EDITING, notice: 'checkout.cancelled' });
        return;
      }
      await navigate(next.path);
      if (next.kind === 'placed') useCart.setState({ lines: [] });
      return;
    }
    if (outcome.kind === 'stale') {
      refreshCatalog();
      show({ kind: 'stale', attempt: outcome.attempt, totals: outcome.totals, notice: null });
      return;
    }
    const { refusal } = outcome;
    if (refusal.catalogChanged) refreshCatalog();
    if (confirming && !refusal.outcomeKnown)
      show({ kind: 'stale', ...confirming, notice: refusal.message });
    else show({ ...EDITING, notice: refusal.message, toCart: refusal.catalogChanged });
  };

  const header = <h1>{t('checkout.title')}</h1>;
  if (lines.length === 0)
    return (
      <section className="flex flex-col gap-4 wrap-break-word">
        {header}
        <EmptyCheckout />
      </section>
    );
  if (!ingredients.data || !products.data) {
    const failed = ingredients.isError || products.isError;
    return (
      <section className="flex flex-col gap-4 wrap-break-word">
        {header}
        <p role={failed ? 'alert' : 'status'} className="min-h-svh text-muted">
          {t(failed ? 'errors.generic' : 'cart.loading')}
        </p>
      </section>
    );
  }
  const catalog = { ingredients: ingredients.data, products: products.data };

  return (
    <section className="flex flex-col gap-6 wrap-break-word">
      {header}
      <CheckoutView
        lines={lines}
        catalog={catalog}
        session={session}
        state={state}
        onSignIn={async (form) => {
          await customer.login({
            email: formText(form, 'email'),
            password: formText(form, 'password'),
          });
        }}
        onFormChange={() => {
          attempts.reset();
          if (state.kind !== 'sending') show(EDITING);
        }}
        onPlace={(form) => {
          const built = checkoutBody(lines, catalog, contactOf(form));
          if (!built.ok) {
            const toCart = built.issues.includes('lines');
            show({
              ...EDITING,
              issues: built.issues,
              notice: toCart ? 'checkout.cartProblem' : null,
              toCart,
            });
            return;
          }
          show({ kind: 'sending' });
          void attempts.press(built.body).then((outcome) => settle(outcome, null));
        }}
        onConfirm={(stale) => {
          show({ kind: 'sending' });
          void attempts.confirm(stale).then((outcome) => settle(outcome, stale));
        }}
      />
    </section>
  );
}
