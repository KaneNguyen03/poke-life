import type { AdminIngredientView, AdminProductView, RecipeItem } from '@poke-life/contracts';
import { INGREDIENT_CATEGORIES } from '@poke-life/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
  type SubmitEvent,
} from 'react';
import { clientFor } from '../../../shared/api/browser.js';
import type { ApiClient } from '../../../shared/api/client.js';
import { formatKcal, formatVnd } from '../../../shared/i18n/format.js';
import { useI18n } from '../../../shared/i18n/i18n.js';
import type { Locale, MessageKey } from '../../../shared/i18n/messages.js';
import { iconClass } from '../../../shared/ui/Icon.js';
import { IngredientDrawing } from '../../../shared/ui/IngredientDrawing.js';
import { ProductPhoto } from '../../../shared/ui/ProductPhoto.js';
import { kcalPillClass, panelClass, priceClass } from '../../../shared/ui/classes.js';
import { buttonClass, Field, inputClass } from '../../../shared/ui/Field.js';
import { errorMessageKey } from '../../auth/error-message.js';
import { useSession } from '../../auth/session.js';
import { localName } from '../../bowl-builder/violations.js';
import { ERROR_LINE, viewerOf } from '../../orders/OrderPlacedPage.js';
import {
  archiveRequest,
  attempt,
  availabilityRequest,
  catalogQuery,
  FIELD_KINDS,
  INGREDIENT_FIELDS,
  ingredientRequest,
  MAX_RECIPE_PORTIONS,
  PORTIONS,
  productFields,
  productRequest,
  recipeFrom,
  recipeKcal,
  recipeRequest,
  type Built,
  type Catalog,
  type CatalogRequest,
  type FieldErrors,
  type FieldName,
} from './catalog-admin.js';

type Item = AdminIngredientView | AdminProductView;

export type Open =
  | { dialog: 'ingredient'; item: AdminIngredientView | null }
  | { dialog: 'product'; item: AdminProductView | null }
  | { dialog: 'recipe'; item: AdminProductView }
  | { dialog: 'archive'; item: Item };

interface Actions {
  client: Pick<ApiClient, 'request'>;
  focus: string | null;
  onOpen: (open: Open | null) => void;
  onWritten: (id: string | null) => Promise<void>;
  onFocused: () => void;
}

const DIALOG =
  'm-auto w-[calc(100%-2rem)] max-w-2xl rounded-xl bg-surface p-4 text-ink shadow-(--shadow-lg) backdrop:bg-canvas/80 sm:p-6';
const WIDE_ON_PHONE = 'max-[400px]:w-full wrap-anywhere';
const CELL = 'py-3 pr-4 max-sm:p-0';
const ROW =
  'border-t border-line max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-4 max-sm:gap-y-2 max-sm:rounded-lg max-sm:border max-sm:bg-surface max-sm:p-4';
const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-4';

const COLUMNS = [
  'admin.catalog.column.name',
  'admin.catalog.column.category',
  'admin.catalog.column.kcal',
  'admin.catalog.column.price',
  'admin.catalog.column.status',
  'admin.catalog.column.actions',
] as const satisfies readonly MessageKey[];

const HINTS: Partial<Record<FieldName, MessageKey>> = {
  slug: 'admin.catalog.hint.slug',
  tags: 'admin.catalog.hint.tags',
};

const DIALOG_TITLES = {
  ingredient: 'admin.catalog.editTitle',
  product: 'admin.catalog.editTitle',
  recipe: 'admin.catalog.recipeTitle',
  archive: 'admin.catalog.archiveTitle',
} as const satisfies Record<Open['dialog'], MessageKey>;

function statusKey(item: Item): MessageKey {
  if (item.archivedAt !== null) return 'admin.catalog.status.archived';
  return item.isAvailable ? 'admin.catalog.status.available' : 'menu.unavailable';
}

function opensOf(item: Item): [MessageKey, Open][] {
  const archive: [MessageKey, Open] = ['admin.catalog.archive', { dialog: 'archive', item }];
  if (!('kind' in item)) return [['admin.catalog.edit', { dialog: 'ingredient', item }], archive];
  const recipe: [MessageKey, Open][] =
    item.kind === 'SIGNATURE_BOWL'
      ? [['admin.catalog.editRecipe', { dialog: 'recipe', item }]]
      : [];
  return [['admin.catalog.edit', { dialog: 'product', item }], ...recipe, archive];
}

function closeDialog(element: Element) {
  element.closest('dialog')?.close();
}

function focusField(form: HTMLFormElement, name: string | undefined) {
  const field = name === undefined ? null : form.elements.namedItem(name);
  if (field instanceof HTMLElement) field.focus();
}

function useFocusRequest<T extends HTMLElement>(actions: Actions | null, id: string) {
  const ref = useRef<T>(null);
  const requested = actions?.focus === id;
  const onFocused = actions?.onFocused;
  useEffect(() => {
    if (!requested) return;
    ref.current?.focus();
    onFocused?.();
  }, [requested, onFocused]);
  return ref;
}

function useAttempt(actions: Actions) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (request: CatalogRequest) => {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    const outcome = await attempt(actions.client, request);
    pending.current = false;
    setBusy(false);
    return outcome;
  };
  return { busy, run };
}

function Names({ item }: { item: Item }) {
  const { locale } = useI18n();
  const other: Locale = locale === 'vi' ? 'en' : 'vi';
  return (
    <span className="flex min-w-0 flex-col font-semibold">
      {localName(item, locale)}
      <span lang={other} className="text-sm font-normal text-muted">
        {localName(item, other)}
      </span>
    </span>
  );
}

function AvailabilityButton({
  ingredient,
  nameId,
  actions,
}: {
  ingredient: AdminIngredientView;
  nameId: string;
  actions: Actions;
}) {
  const { t } = useI18n();
  const { busy, run } = useAttempt(actions);
  const [failure, setFailure] = useState<MessageKey | null>(null);
  const toggle = async () => {
    const outcome = await run(availabilityRequest(ingredient));
    if (outcome) setFailure('failure' in outcome ? outcome.failure : null);
    if (outcome && 'id' in outcome) await actions.onWritten(null);
  };
  const label = ingredient.isAvailable ? 'markUnavailable' : 'markAvailable';
  return (
    <>
      <button
        type="button"
        aria-describedby={nameId}
        aria-disabled={busy || undefined}
        className={`${buttonClass('quiet')} wrap-anywhere`}
        onClick={() => void toggle()}
      >
        {t(`admin.catalog.${label}`)}
      </button>
      {failure ? (
        <p role="alert" className={`${ERROR_LINE} basis-full`}>
          {t(failure)}
        </p>
      ) : null}
    </>
  );
}

function RowActions({
  item,
  nameId,
  actions,
  children,
}: {
  item: Item;
  nameId: string;
  actions: Actions;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  if (item.archivedAt !== null) return null;
  return (
    <div className="flex basis-full flex-wrap gap-2">
      {children}
      {opensOf(item).map(([label, open]) => (
        <button
          key={label}
          type="button"
          aria-haspopup="dialog"
          aria-describedby={nameId}
          className={`${buttonClass(open.dialog === 'archive' ? 'danger-quiet' : 'quiet')} wrap-anywhere`}
          onClick={() => {
            actions.onOpen(open);
          }}
        >
          {t(label)}
        </button>
      ))}
    </div>
  );
}

function IngredientRow({
  ingredient,
  actions,
}: {
  ingredient: AdminIngredientView;
  actions: Actions | null;
}) {
  const { t, locale } = useI18n();
  const nameId = useId();
  const heading = useFocusRequest<HTMLTableCellElement>(actions, ingredient.id);
  return (
    <tr data-ingredient={ingredient.slug} className={ROW}>
      <th
        ref={heading}
        id={nameId}
        scope="row"
        tabIndex={-1}
        className={`${CELL} max-sm:basis-full`}
      >
        <span className="flex flex-wrap items-center gap-3">
          <IngredientDrawing slug={ingredient.slug} className="size-12" />
          <Names item={ingredient} />
        </span>
      </th>
      <td className={CELL}>{t(`bowl.category.${ingredient.category}`)}</td>
      <td className={CELL}>
        <span className={kcalPillClass}>{formatKcal(ingredient.kcalPerPortion, locale)}</span>
      </td>
      <td className={`${CELL} ${priceClass('lg')}`}>{formatVnd(ingredient.priceVnd, locale)}</td>
      <td className={`${CELL} font-semibold`}>{t(statusKey(ingredient))}</td>
      {actions ? (
        <td className={`${CELL} max-sm:basis-full`}>
          <RowActions item={ingredient} nameId={nameId} actions={actions}>
            <AvailabilityButton ingredient={ingredient} nameId={nameId} actions={actions} />
          </RowActions>
        </td>
      ) : null}
    </tr>
  );
}

function ProductRow({
  product,
  catalog,
  actions,
}: {
  product: AdminProductView;
  catalog: Catalog;
  actions: Actions | null;
}) {
  const { t, locale } = useI18n();
  const nameId = useId();
  const heading = useFocusRequest<HTMLHeadingElement>(actions, product.id);
  const recipe = product.recipe.map(({ ingredientId, portions }) => {
    const ingredient = catalog.ingredients.find(({ id }) => id === ingredientId);
    return `${ingredient ? localName(ingredient, locale) : ingredientId} × ${String(portions)}`;
  });
  return (
    <li
      data-product={product.slug}
      className="flex flex-wrap items-start gap-x-4 gap-y-3 rounded-lg border border-line bg-surface p-4"
    >
      <ProductPhoto product={product} place="cart-line" decorative />
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <h4 ref={heading} id={nameId} tabIndex={-1} className="text-lg">
          <Names item={product} />
        </h4>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {t(`admin.catalog.kind.${product.kind}`)}
          <span className={priceClass('lg')}>{formatVnd(product.priceVnd, locale)}</span>
          <span className={kcalPillClass}>{formatKcal(product.kcal, locale)}</span>
          <span className="font-semibold">{t(statusKey(product))}</span>
        </p>
        {recipe.length > 0 ? <p className="text-sm text-muted">{recipe.join(', ')}</p> : null}
      </div>
      {actions ? <RowActions item={product} nameId={nameId} actions={actions} /> : null}
    </li>
  );
}

function CatalogSection({
  title,
  open,
  actions,
  children,
}: {
  title: MessageKey;
  open: Open;
  actions: Actions | null;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl">{t(title)}</h3>
        {actions ? (
          <button
            type="button"
            aria-haspopup="dialog"
            className={`${buttonClass('quiet')} wrap-anywhere`}
            onClick={() => {
              actions.onOpen(open);
            }}
          >
            {t(
              open.dialog === 'ingredient'
                ? 'admin.catalog.newIngredient'
                : 'admin.catalog.newProduct',
            )}
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (ref.current?.open !== false) return;
    ref.current.showModal();
    ref.current.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} className={DIALOG} onClose={onClose}>
      <h2 id={titleId} className="mb-4 text-xl">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

function WriteForm({
  build,
  actions,
  archive = false,
  children,
}: {
  build: (form: FormData) => Built;
  actions: Actions;
  archive?: boolean;
  children: (errors: FieldErrors) => ReactNode;
}) {
  const { t } = useI18n();
  const { busy, run } = useAttempt(actions);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<MessageKey | null>(null);
  const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const built = build(new FormData(form));
    setErrors(built.errors ?? {});
    setFailure(null);
    focusField(form, Object.keys(built.errors ?? {})[0]);
    const outcome = built.errors ? null : await run(built.request);
    if (outcome && 'id' in outcome) {
      closeDialog(form);
      await actions.onWritten(outcome.id);
    } else if (outcome) {
      setErrors(outcome.errors ?? {});
      if (!outcome.errors) setFailure(outcome.failure);
      focusField(form, Object.keys(outcome.errors ?? {})[0]);
    }
  };
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)}>
      {children(errors)}
      {failure ? (
        <p role="alert" className={ERROR_LINE}>
          {t(failure)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          aria-disabled={busy || undefined}
          className={`${buttonClass(archive ? 'danger-quiet' : 'primary')} ${WIDE_ON_PHONE}`}
        >
          {t(archive ? 'admin.catalog.archive' : 'admin.catalog.save')}
        </button>
        <button
          type="button"
          data-autofocus={archive || undefined}
          className={`${buttonClass('quiet')} ${WIDE_ON_PHONE}`}
          onClick={(event) => {
            closeDialog(event.currentTarget);
          }}
        >
          {t(archive ? 'admin.catalog.keep' : 'admin.catalog.cancel')}
        </button>
      </div>
    </form>
  );
}

function Select({ label, ...select }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select id={id} className={inputClass} {...select} />
    </div>
  );
}

function shownValue(item: Item | null, name: FieldName): string | undefined {
  const value: unknown = item ? Object.getOwnPropertyDescriptor(item, name)?.value : undefined;
  if (Array.isArray(value)) return value.join(', ');
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function FormField({
  name,
  item,
  errors,
}: {
  name: FieldName;
  item: Item | null;
  errors: FieldErrors;
}) {
  const { t } = useI18n();
  const label = t(`admin.catalog.field.${name}`);
  const kind = FIELD_KINDS[name];
  const error = errors[name];
  const hint = HINTS[name];
  if (kind === 'check')
    return (
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input
          type="checkbox"
          name={name}
          defaultChecked={item?.isAvailable ?? true}
          className="size-5 accent-brand"
        />
        {label}
      </label>
    );
  if (kind === 'category')
    return (
      <Select label={label} name={name} defaultValue={shownValue(item, name)}>
        {INGREDIENT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {t(`bowl.category.${category}`)}
          </option>
        ))}
      </Select>
    );
  return (
    <Field
      label={label}
      name={name}
      type="text"
      {...(kind === 'number' ? { inputMode: 'numeric' as const } : {})}
      defaultValue={shownValue(item, name)}
      {...(hint ? { hint: t(hint) } : {})}
      {...(error ? { error: t(error) } : {})}
    />
  );
}

function RecipeFields({
  ingredients,
  recipe,
  errors,
}: {
  ingredients: readonly AdminIngredientView[];
  recipe: readonly RecipeItem[];
  errors: FieldErrors;
}) {
  const { t, locale } = useI18n();
  const hintId = useId();
  const [kcal, setKcal] = useState(() => recipeKcal(ingredients, recipe));
  const portionsOf = new Map(recipe.map((item) => [item.ingredientId, item.portions]));
  const archived = ` (${t('admin.catalog.status.archived')})`;
  return (
    <fieldset
      aria-describedby={hintId}
      className="flex min-w-0 flex-col gap-3"
      onInput={(event) => {
        const { form } = event.currentTarget;
        if (form) setKcal(recipeKcal(ingredients, recipeFrom(new FormData(form))));
      }}
    >
      <legend className="text-lg font-semibold">{t('admin.catalog.recipe')}</legend>
      <p id={hintId} className="text-sm text-muted">
        {t('admin.catalog.hint.recipe')}
      </p>
      <p className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-surface py-2 font-semibold">
        {t('admin.catalog.recipeKcal')}
        <output aria-live="polite" className={kcalPillClass}>
          {formatKcal(kcal, locale)}
        </output>
      </p>
      {INGREDIENT_CATEGORIES.map((category) => (
        <div
          key={category}
          className="grid grid-cols-[repeat(auto-fill,minmax(min(9rem,100%),1fr))] gap-3"
        >
          <h3 className="col-span-full text-base font-semibold">
            {t(`bowl.category.${category}`)}
          </h3>
          {ingredients
            .filter(
              (one) =>
                one.category === category && (one.archivedAt === null || portionsOf.has(one.id)),
            )
            .map((ingredient) => {
              const error = errors[`${PORTIONS}${ingredient.id}`];
              return (
                <Field
                  key={ingredient.id}
                  label={`${localName(ingredient, locale)}${ingredient.archivedAt === null ? '' : archived}`}
                  name={`${PORTIONS}${ingredient.id}`}
                  type="number"
                  min={0}
                  max={MAX_RECIPE_PORTIONS}
                  defaultValue={portionsOf.get(ingredient.id) ?? 0}
                  {...(error ? { error: t(error) } : {})}
                />
              );
            })}
        </div>
      ))}
      {errors.recipe ? (
        <p role="alert" className={ERROR_LINE}>
          {t(errors.recipe)}
        </p>
      ) : null}
    </fieldset>
  );
}

function ProductForm({
  item,
  catalog,
  actions,
}: {
  item: AdminProductView | null;
  catalog: Catalog;
  actions: Actions;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<string>(item?.kind ?? 'SIGNATURE_BOWL');
  return (
    <WriteForm build={(form) => productRequest(item, form)} actions={actions}>
      {(errors) => (
        <>
          <div className={GRID}>
            {item ? null : (
              <Select
                label={t('admin.catalog.field.kind')}
                name="kind"
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value);
                }}
              >
                <option value="SIGNATURE_BOWL">{t('admin.catalog.kind.SIGNATURE_BOWL')}</option>
                <option value="SIDE">{t('admin.catalog.kind.SIDE')}</option>
              </Select>
            )}
            {productFields(kind).map((name) => (
              <FormField key={name} name={name} item={item} errors={errors} />
            ))}
          </div>
          {item || kind === 'SIDE' ? null : (
            <RecipeFields ingredients={catalog.ingredients} recipe={[]} errors={errors} />
          )}
        </>
      )}
    </WriteForm>
  );
}

function DialogForm({
  open,
  catalog,
  actions,
}: {
  open: Open;
  catalog: Catalog;
  actions: Actions;
}) {
  const { t, locale } = useI18n();
  switch (open.dialog) {
    case 'ingredient':
      return (
        <WriteForm build={(form) => ingredientRequest(open.item, form)} actions={actions}>
          {(errors) => (
            <div className={GRID}>
              {INGREDIENT_FIELDS.map((name) => (
                <FormField key={name} name={name} item={open.item} errors={errors} />
              ))}
            </div>
          )}
        </WriteForm>
      );
    case 'product':
      return <ProductForm item={open.item} catalog={catalog} actions={actions} />;
    case 'recipe':
      return (
        <WriteForm build={(form) => recipeRequest(open.item, form)} actions={actions}>
          {(errors) => (
            <RecipeFields
              ingredients={catalog.ingredients}
              recipe={open.item.recipe}
              errors={errors}
            />
          )}
        </WriteForm>
      );
    case 'archive': {
      const { item } = open;
      const names = catalog.products
        .filter(
          ({ archivedAt, recipe }) =>
            archivedAt === null && recipe.some(({ ingredientId }) => ingredientId === item.id),
        )
        .map((product) => localName(product, locale))
        .join(', ');
      return (
        <WriteForm build={() => ({ request: archiveRequest(item) })} actions={actions} archive>
          {() => (
            <p className="text-muted">
              {t(
                'kind' in item
                  ? 'admin.catalog.archiveBody'
                  : 'admin.catalog.archiveIngredientBody',
              )}
              {names ? ` ${t('admin.catalog.archiveHeldBy', { names })}` : null}
            </p>
          )}
        </WriteForm>
      );
    }
  }
}

export function CatalogView({
  catalog,
  error,
  readOnly,
  open,
  actions,
}: {
  catalog: Catalog | undefined;
  error: unknown;
  readOnly: boolean;
  open: Open | null;
  actions: Actions;
}) {
  const { t, locale } = useI18n();
  if (!catalog)
    return error ? (
      <p role="alert" className={ERROR_LINE}>
        {t(errorMessageKey(error))}
      </p>
    ) : (
      <p role="status" className="text-muted">
        {t('admin.catalog.loading')}
      </p>
    );
  const writable = readOnly ? null : actions;
  const newTitle =
    open?.dialog === 'ingredient' ? 'admin.catalog.newIngredient' : 'admin.catalog.newProduct';
  return (
    <>
      {readOnly ? (
        <p className={`${panelClass} ${iconClass('info')} flex items-start gap-2 p-4`}>
          {t('admin.catalog.readOnly')}
        </p>
      ) : null}
      <CatalogSection
        title="admin.catalog.ingredients"
        open={{ dialog: 'ingredient', item: null }}
        actions={writable}
      >
        <table
          aria-label={t('admin.catalog.ingredients')}
          className="w-full text-left max-sm:block"
        >
          <thead className="text-sm text-muted max-sm:sr-only">
            <tr>
              {(writable ? COLUMNS : COLUMNS.slice(0, -1)).map((column) => (
                <th key={column} scope="col" className={`${CELL} font-medium`}>
                  {t(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-sm:flex max-sm:flex-col max-sm:gap-3">
            {catalog.ingredients.map((ingredient) => (
              <IngredientRow key={ingredient.id} ingredient={ingredient} actions={writable} />
            ))}
          </tbody>
        </table>
      </CatalogSection>
      <CatalogSection
        title="admin.catalog.products"
        open={{ dialog: 'product', item: null }}
        actions={writable}
      >
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
          {catalog.products.map((product) => (
            <ProductRow key={product.id} product={product} catalog={catalog} actions={writable} />
          ))}
        </ul>
      </CatalogSection>
      {open && writable ? (
        <Dialog
          title={
            open.item
              ? t(DIALOG_TITLES[open.dialog], { name: localName(open.item, locale) })
              : t(newTitle)
          }
          onClose={() => {
            writable.onOpen(null);
          }}
        >
          <DialogForm open={open} catalog={catalog} actions={writable} />
        </Dialog>
      ) : null}
    </>
  );
}

export function CatalogPage() {
  const { t } = useI18n();
  const admin = clientFor('admin');
  const session = useSession(admin);
  const queryClient = useQueryClient();
  const query = catalogQuery(admin, viewerOf(session));
  const catalog = useQuery(query);
  const [open, setOpen] = useState<Open | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-6 wrap-break-word">
      <h2 className="text-2xl">{t('admin.catalog.title')}</h2>
      <CatalogView
        catalog={catalog.data}
        error={catalog.error}
        readOnly={session.status !== 'signed-in' || session.user.sandboxId !== null}
        open={open}
        actions={{
          client: admin,
          focus,
          onOpen: setOpen,
          onWritten: async (id) => {
            await queryClient.invalidateQueries({ queryKey: query.queryKey });
            setFocus(id);
          },
          onFocused: () => {
            setFocus(null);
          },
        }}
      />
    </section>
  );
}
