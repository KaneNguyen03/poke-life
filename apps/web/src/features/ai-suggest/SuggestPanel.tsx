import {
  bowlSuggestionsSchema,
  DIETS,
  MAX_TARGET_KCAL,
  MIN_TARGET_KCAL,
  type BowlSuggestion,
  type BowlSuggestionsRequest,
  type BowlSuggestionsView,
  type Diet,
  type IngredientView,
} from '@poke-life/contracts';
import type { Selection } from '@poke-life/domain';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { ApiClient, SessionState } from '../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../shared/i18n/format.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import {
  cardClass,
  kcalPillClass,
  panelClass,
  priceClass,
  slotBadgeClass,
} from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { IngredientDrawing } from '../../shared/ui/IngredientDrawing.js';
import { ingredientsQuery } from '../bowl-builder/ingredients-query.js';
import { localName } from '../bowl-builder/violations.js';
import { ERROR_LINE } from '../orders/OrderPlacedPage.js';

const KCAL_STEP = 25;
const FIRST_TARGET_KCAL = 600;
const REREAD_LIMIT_MS = 3_000;

export interface Asked {
  targetKcal: number;
  diet: readonly Diet[];
  locale: BowlSuggestionsRequest['locale'];
}

export type Answer =
  | { kind: 'none' | 'loading' | 'limited' | 'failed' | 'changed' }
  | ({ kind: 'answered'; asked: Asked } & BowlSuggestionsView);

export async function ask(client: Pick<ApiClient, 'request'>, asked: Asked): Promise<Answer> {
  try {
    const view = await client.request('/ai/bowl-suggestions', bowlSuggestionsSchema, {
      method: 'POST',
      body: JSON.stringify(asked),
    });
    return { kind: 'answered', asked, ...view };
  } catch (error) {
    return {
      kind: error instanceof ApiError && error.code === 'RATE_LIMITED' ? 'limited' : 'failed',
    };
  }
}

const madeOf =
  (ingredients: readonly IngredientView[]) =>
  ({ items }: BowlSuggestion) =>
    items.every(({ ingredientId }) => ingredients.some(({ id }) => id === ingredientId));

export interface PanelView {
  open: boolean;
  targetKcal: number;
  diet: readonly Diet[];
  answer: Answer;
  building: boolean;
  ingredients: readonly IngredientView[];
}

export interface PanelActions {
  onToggle: () => void;
  onTarget: (kcal: number) => void;
  onDiet: (diet: Diet) => void;
  onAsk: () => void;
  onUse: (items: readonly Selection[]) => void;
}

const WRAPS = 'flex-wrap justify-center text-center';

const NARROW = '@max-xs:px-3 @max-xs:text-sm';

const SLIDER = [
  'h-11 min-w-0 grow basis-48 cursor-pointer appearance-none bg-transparent',
  '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full',
  '[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-brand)_var(--filled),var(--color-line-strong)_var(--filled))]',
  '[&::-webkit-slider-thumb]:-mt-2.25 [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none',
  '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface',
  '[&::-webkit-slider-thumb]:bg-brand [&::-webkit-slider-thumb]:shadow-(--shadow-sm)',
  '[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-line-strong',
  '[&::-moz-range-progress]:h-1.5 [&::-moz-range-progress]:rounded-full [&::-moz-range-progress]:bg-brand',
  '[&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2',
  '[&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-brand',
].join(' ');

const QUIET_LINE = `${iconClass('info')} flex items-start gap-1.5 text-sm text-ink`;

function Status({ answer, open }: { answer: Answer; open: boolean }) {
  const { t, locale } = useI18n();
  const said =
    answer.kind === 'answered'
      ? answer.suggestions.length > 0
        ? {
            text: t('ai.found', {
              kcal: formatKcal(answer.asked.targetKcal, locale),
              count: String(answer.suggestions.length),
            }),
            look: 'font-semibold',
          }
        : {
            text: t('ai.empty', { kcal: formatKcal(answer.asked.targetKcal, locale) }),
            look: QUIET_LINE,
          }
      : {
          none: { text: '', look: '' },
          loading: { text: t('ai.loading'), look: 'text-sm text-muted' },
          limited: { text: t('ai.limited'), look: QUIET_LINE },
          failed: { text: t('errors.generic'), look: ERROR_LINE },
          changed: { text: t('ai.changed'), look: QUIET_LINE },
        }[answer.kind];
  return (
    <p role="status" data-answer={answer.kind} className={open ? said.look : 'sr-only'}>
      {said.text}
    </p>
  );
}

export function SuggestPanelView({
  open,
  targetKcal,
  diet,
  answer: latest,
  building,
  ingredients,
  onToggle,
  onTarget,
  onDiet,
  onAsk,
  onUse,
}: PanelView & PanelActions) {
  const { t, locale } = useI18n();
  const ids = useId();
  const [bodyId, sliderId, noteId] = ['body', 'slider', 'note'].map((part) => `${ids}-${part}`);
  const answer: Answer =
    latest.kind !== 'answered'
      ? latest
      : latest.asked.targetKcal !== targetKcal ||
          latest.asked.diet.length !== diet.length ||
          diet.some((choice) => !latest.asked.diet.includes(choice))
        ? { kind: 'changed' }
        : { ...latest, suggestions: latest.suggestions.filter(madeOf(ingredients)) };
  const cards = open && answer.kind === 'answered' ? answer.suggestions : [];
  const fallback = answer.kind === 'answered' && answer.source === 'fallback';
  const askedIn = answer.kind === 'answered' ? answer.asked.locale : locale;
  return (
    <section data-testid="ai-suggest" className="@container flex flex-col gap-4 wrap-break-word">
      <div className={`${panelClass} flex flex-col gap-4 p-5 @max-xs:p-2.5 lg:p-7`}>
        <h2 className="text-xl">{t('ai.title')}</h2>
        <p className="max-w-(--container-prose) text-muted">{t('ai.intro')}</p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          data-action="toggle-suggest"
          className={`${buttonClass('quiet')} ${iconClass(open ? 'minus' : 'plus')} ${WRAPS} ${NARROW} self-start pl-4`}
          onClick={onToggle}
        >
          {t('ai.open')}
        </button>
        <div id={bodyId} className={open ? 'flex flex-col gap-5' : 'contents'}>
          <form
            hidden={!open}
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              onAsk();
            }}
          >
            <div className="flex max-w-(--container-prose) flex-col gap-1">
              <label htmlFor={sliderId} className="text-sm font-medium">
                {t('ai.target')}
              </label>
              <div className="flex flex-wrap items-center gap-x-4">
                <input
                  id={sliderId}
                  type="range"
                  min={MIN_TARGET_KCAL}
                  max={MAX_TARGET_KCAL}
                  step={KCAL_STEP}
                  value={targetKcal}
                  aria-valuetext={formatKcal(targetKcal, locale)}
                  style={
                    {
                      '--filled': `${String(((targetKcal - MIN_TARGET_KCAL) / (MAX_TARGET_KCAL - MIN_TARGET_KCAL)) * 100)}%`,
                    } as CSSProperties
                  }
                  className={SLIDER}
                  onChange={(event) => {
                    onTarget(Number(event.target.value));
                  }}
                />
                <span data-field="target" className="font-semibold whitespace-nowrap tabular-nums">
                  {formatKcal(targetKcal, locale)}
                </span>
              </div>
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">{t('ai.diet')}</legend>
              <div className="flex flex-wrap gap-2">
                {DIETS.map((choice) => {
                  const on = diet.includes(choice);
                  return (
                    <button
                      key={choice}
                      type="button"
                      aria-pressed={on}
                      data-diet={choice}
                      className={`${buttonClass('quiet')} ${iconClass(on ? 'check' : 'plus')} ${WRAPS} ${NARROW} pl-4 aria-pressed:border-brand aria-pressed:bg-brand-soft`}
                      onClick={() => {
                        onDiet(choice);
                      }}
                    >
                      {t(`ai.diet.${choice}`)}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <button
              type="submit"
              data-action="ask"
              aria-disabled={answer.kind === 'loading' || undefined}
              className={`${buttonClass('brand-quiet')} ${iconClass('arrow', 'after')} ${WRAPS} ${NARROW} self-start`}
            >
              {t('ai.ask')}
            </button>
          </form>
          <Status answer={answer} open={open} />
          {cards.length > 0 && askedIn !== locale ? (
            <p className={QUIET_LINE}>
              {t('ai.otherLanguage', { language: t(`ai.language.${askedIn}`) })}
            </p>
          ) : null}
          {cards.length > 0 && building ? (
            <p id={noteId} className={QUIET_LINE}>
              {t('ai.replaces')}
            </p>
          ) : null}
        </div>
      </div>
      {cards.length > 0 ? (
        <ul
          aria-label={t('ai.cards')}
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-4"
        >
          {cards.map((suggestion, index) => (
            <li
              key={index}
              data-testid="suggestion"
              className={`${cardClass()} flex flex-col items-start gap-3 p-4 sm:p-5`}
            >
              <h3 lang={askedIn} className="font-display text-lg font-semibold tracking-snug">
                {suggestion.name}
              </h3>
              {fallback ? (
                <span data-field="fallback" className={slotBadgeClass}>
                  {t('ai.fallback')}
                </span>
              ) : null}
              {fallback ? null : (
                <p lang={askedIn} className="text-sm text-muted">
                  {suggestion.reason}
                </p>
              )}
              <ul aria-label={t('ai.items')} className="flex flex-wrap gap-x-3 gap-y-2">
                {suggestion.items.map(({ ingredientId, portions }) => {
                  const ingredient = ingredients.find(({ id }) => id === ingredientId);
                  return ingredient ? (
                    <li
                      key={ingredientId}
                      data-slug={ingredient.slug}
                      className="flex items-center gap-2 text-sm font-medium @max-xs:flex-wrap"
                    >
                      <IngredientDrawing slug={ingredient.slug} tinted className="size-10" />
                      {localName(ingredient, locale)}
                      {portions > 1 ? ` ×${String(portions)}` : ''}
                    </li>
                  ) : null;
                })}
              </ul>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span data-field="kcal" className={`${kcalPillClass} ${WRAPS}`}>
                  {formatKcal(suggestion.kcal, locale)}
                </span>
                <span data-field="price" className={priceClass('lg')}>
                  {formatVnd(suggestion.priceVnd, locale)}
                </span>
              </p>
              <button
                type="button"
                data-action="use"
                aria-label={t('ai.useNamed', { name: suggestion.name })}
                aria-describedby={building ? noteId : undefined}
                className={`${buttonClass('quiet')} mt-auto`}
                onClick={() => {
                  onUse(suggestion.items);
                }}
              >
                {t('ai.use')}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

async function readIngredientsAgain(queryClient: QueryClient, client: ApiClient) {
  const query = ingredientsQuery(client);
  const limit = Promise.withResolvers<undefined>();
  const timer = setTimeout(limit.resolve, REREAD_LIMIT_MS);
  await Promise.race([queryClient.query({ ...query, retry: false }), limit.promise]).catch(
    () => undefined,
  );
  clearTimeout(timer);
  await queryClient.cancelQueries({ queryKey: query.queryKey });
}

function Asker({
  client,
  building,
  onUse,
}: {
  client: ApiClient;
  building: boolean;
  onUse: PanelActions['onUse'];
}) {
  const { locale } = useI18n();
  const queryClient = useQueryClient();
  const catalog = useQuery({ ...ingredientsQuery(client), refetchOnMount: false });
  const ingredients = catalog.data ?? [];
  const [open, setOpen] = useState(false);
  const [targetKcal, setTargetKcal] = useState(FIRST_TARGET_KCAL);
  const [diet, setDiet] = useState<readonly Diet[]>([]);
  const [answer, setAnswer] = useState<Answer>({ kind: 'none' });
  const asking = useRef(false);
  return (
    <SuggestPanelView
      open={open}
      targetKcal={targetKcal}
      diet={diet}
      answer={answer}
      building={building}
      ingredients={ingredients}
      onToggle={() => {
        setOpen(!open);
      }}
      onTarget={setTargetKcal}
      onDiet={(choice) => {
        setDiet(diet.includes(choice) ? diet.filter((d) => d !== choice) : [...diet, choice]);
      }}
      onAsk={() => {
        if (asking.current) return;
        asking.current = true;
        setAnswer({ kind: 'loading' });
        void ask(client, { targetKcal, diet, locale }).then(async (next) => {
          if (next.kind === 'answered' && !next.suggestions.every(madeOf(ingredients))) {
            await readIngredientsAgain(queryClient, client);
          }
          asking.current = false;
          setAnswer(next);
        });
      }}
      onUse={onUse}
    />
  );
}

export function SignedOutPanel() {
  const { t } = useI18n();
  return (
    <section
      data-testid="ai-suggest"
      className={`${panelClass} flex flex-col items-start gap-3 p-4 wrap-break-word sm:p-5 lg:p-7`}
    >
      <h2 className="text-xl">{t('ai.title')}</h2>
      <p>{t('ai.signedOut')}</p>
      <div className="flex flex-wrap gap-2">
        <Link to="/login" className={buttonClass('quiet')}>
          {t('nav.signIn')}
        </Link>
        <Link to="/" className={buttonClass('quiet')}>
          {t('ai.demoOnMenu')}
        </Link>
      </div>
    </section>
  );
}

const UNKNOWN_SESSION: SessionState = { status: 'unknown' };

export function SuggestPanel({
  building,
  onUse,
}: {
  building: boolean;
  onUse: PanelActions['onUse'];
}) {
  const client = clientFor('customer');
  useEffect(() => {
    void client.restore();
  }, [client]);
  const session = useSyncExternalStore(client.subscribe, client.getState, () => UNKNOWN_SESSION);
  if (session.status === 'unknown') return null;
  if (session.status === 'signed-out') return <SignedOutPanel />;
  return <Asker key={session.user.id} client={client} building={building} onUse={onUse} />;
}
