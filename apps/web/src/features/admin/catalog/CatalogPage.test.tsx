import type { MeResponse } from '@poke-life/contracts';
import { quoteBowl } from '@poke-life/domain';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { formatKcal } from '../../../shared/i18n/format.js';
import { I18nProvider } from '../../../shared/i18n/i18n.js';
import type { Locale } from '../../../shared/i18n/messages.js';
import { solidActions } from '../../checkout/test-orders.js';
import {
  archiveRequest,
  availabilityRequest,
  catalogQuery,
  ingredientRequest,
  productRequest,
  recipeRequest,
  write,
  type Built,
} from './catalog-admin.js';
import { CatalogPage, CatalogView, type Open } from './CatalogPage.js';
import {
  BOWL,
  CATALOG,
  EDAMAME,
  GONE,
  recordingClient,
  RICE,
  SALMON,
  SHOYU,
  SIDE,
} from './test-catalog.js';

const visitor = vi.hoisted((): { session: unknown } => ({ session: null }));

vi.mock('../../../shared/api/browser.js', () => ({
  clientFor: () => ({ getState: () => visitor.session }),
}));

vi.mock('../../auth/session.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useSession: (client: { getState: () => unknown }) => client.getState(),
}));

const render = ({
  readOnly = false,
  open = null,
  locale = 'en',
}: { readOnly?: boolean; open?: Open | null; locale?: Locale } = {}) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale={locale}>
      <CatalogView
        catalog={CATALOG}
        error={null}
        readOnly={readOnly}
        open={open}
        actions={{
          client: recordingClient().client,
          focus: null,
          onOpen: () => undefined,
          onWritten: () => Promise.resolve(),
          onFocused: () => undefined,
        }}
      />
    </I18nProvider>,
  ).replaceAll('<!-- -->', '');

const dialogOf = (html: string) => /<dialog.*<\/dialog>/s.exec(html)?.[0] ?? '';
const decode = (text: string) =>
  text.replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&amp;', '&');
const namesIn = (html: string) =>
  [...html.matchAll(/<(?:input|select) [^>]*name="([^"]*)"/g)].map(([, name = '']) =>
    name.replace(/^portions\..*/, 'portions'),
  );
const buttonsOf = (html: string, row: string) =>
  [
    ...(
      new RegExp(`<(?:tr|li) data-[a-z]+="${row}".*?</(?:tr|li)>`, 's').exec(html)?.[0] ?? ''
    ).matchAll(/<button [^>]*>([^<]*)<\/button>/g),
  ].map(([, label]) => label);

function formDataOf(html: string): FormData {
  const form = new FormData();
  for (const [input] of html.matchAll(/<input [^>]*>/g)) {
    const name = /name="([^"]*)"/.exec(input)?.[1];
    if (name === undefined) continue;
    if (!input.includes('type="checkbox"'))
      form.append(name, decode(/value="([^"]*)"/.exec(input)?.[1] ?? ''));
    else if (input.includes('checked=""')) form.append(name, 'on');
  }
  for (const [, name = '', options = ''] of html.matchAll(
    /<select [^>]*name="([^"]*)"[^>]*>(.*?)<\/select>/gs,
  ))
    form.append(name, /<option value="([^"]*)" selected=""/.exec(options)?.[1] ?? '');
  return form;
}

const holdsPhoto = (body: unknown) =>
  typeof body === 'object' && body !== null && 'imageUrl' in body;

async function sentBy(built: Built) {
  if (built.errors)
    throw new Error(`the form refused its own values: ${JSON.stringify(built.errors)}`);
  const { client, sent } = recordingClient();
  await write(client, built.request);
  return sent[0];
}

const DIALOGS: [string, Open][] = [
  ['a new ingredient', { dialog: 'ingredient', item: null }],
  ['an ingredient edit', { dialog: 'ingredient', item: EDAMAME }],
  ['a new menu item', { dialog: 'product', item: null }],
  ['a bowl edit', { dialog: 'product', item: BOWL }],
  ['a side edit', { dialog: 'product', item: SIDE }],
  ['the recipe editor', { dialog: 'recipe', item: BOWL }],
  ['an archive', { dialog: 'archive', item: BOWL }],
];

describe('the catalog screen', () => {
  it("gives a real admin each row's actions, and an archived row none", () => {
    const html = render();
    expect({
      edamame: buttonsOf(html, 'edamame'),
      tempura: buttonsOf(html, 'tempura'),
      bowl: buttonsOf(html, 'classic-salmon'),
      side: buttonsOf(html, 'miso-soup'),
      archivedSide: buttonsOf(html, 'old-soup'),
    }).toEqual({
      edamame: ['Mark unavailable', 'Edit', 'Archive'],
      tempura: [],
      bowl: ['Edit', 'Edit recipe', 'Archive'],
      side: ['Edit', 'Archive'],
      archivedSide: [],
    });
    expect(/<tr data-ingredient="tempura".*?<\/tr>/s.exec(html)?.[0]).toContain('Archived');
  });

  it('hides every save control from a sandbox admin and shows the read-only banner instead', () => {
    const html = render({ readOnly: true, open: { dialog: 'recipe', item: BOWL } });
    expect(html).toContain('This demo admin can look through the catalog but not change it.');
    expect(html).toContain('Classic Salmon');
    expect(['<button', '<form', '<dialog'].filter((tag) => html.includes(tag))).toEqual([]);
    expect(render()).not.toContain('This demo admin can look');
  });

  it('keeps at most one solid brand action in each state: none on the page, "Save" in each form', () => {
    expect({
      page: solidActions(render()),
      readOnly: solidActions(render({ readOnly: true })),
      ...Object.fromEntries(
        DIALOGS.map(([state, open]) => [state, solidActions(render({ open }))]),
      ),
    }).toEqual({
      page: [],
      readOnly: [],
      'a new ingredient': ['Save'],
      'an ingredient edit': ['Save'],
      'a new menu item': ['Save'],
      'a bowl edit': ['Save'],
      'a side edit': ['Save'],
      'the recipe editor': ['Save'],
      'an archive': [],
    });
  });

  it("gives each form the contract's fields and no photo address", () => {
    const fields = Object.fromEntries(
      DIALOGS.map(([state, open]) => [state, namesIn(dialogOf(render({ open })))]),
    );
    const product = ['slug', 'nameEn', 'nameVi', 'descEn', 'descVi', 'priceVnd', 'isAvailable'];
    const ingredientFields = [
      'slug',
      'nameEn',
      'nameVi',
      'category',
      'kcalPerPortion',
      'priceVnd',
      'portionGrams',
      'maxPortions',
      'tags',
      'isAvailable',
    ];
    expect(fields).toEqual({
      'a new ingredient': ingredientFields,
      'an ingredient edit': ingredientFields,
      'a new menu item': ['kind', ...product, 'portions', 'portions', 'portions', 'portions'],
      'a bowl edit': product,
      'a side edit': [...product, 'kcal'],
      'the recipe editor': ['portions', 'portions', 'portions', 'portions'],
      'an archive': [],
    });
  });

  it('sends no imageUrl in any request, the edit of a product with a photo included', async () => {
    const formFor = (open: Open) => formDataOf(dialogOf(render({ open })));
    const sideForm = formFor({ dialog: 'product', item: SIDE });
    sideForm.append('kind', 'SIDE');
    const bowlForm = formFor({ dialog: 'product', item: null });
    for (const [name, value] of Object.entries({
      slug: 'salmon-bowl',
      nameEn: 'Salmon bowl',
      nameVi: 'Bát cá hồi',
      descEn: 'Salmon.',
      descVi: 'Cá hồi.',
      priceVnd: '150000',
      [`portions.${RICE.id}`]: '1',
      [`portions.${SALMON.id}`]: '2',
    }))
      bowlForm.set(name, value);
    const requests = await Promise.all([
      sentBy(ingredientRequest(EDAMAME, formFor({ dialog: 'ingredient', item: EDAMAME }))),
      sentBy(productRequest(BOWL, formFor({ dialog: 'product', item: BOWL }))),
      sentBy(productRequest(SIDE, formFor({ dialog: 'product', item: SIDE }))),
      sentBy(productRequest(null, sideForm)),
      sentBy(productRequest(null, bowlForm)),
      sentBy(recipeRequest(BOWL, formFor({ dialog: 'recipe', item: BOWL }))),
      sentBy({ request: availabilityRequest(EDAMAME) }),
      sentBy({ request: archiveRequest(BOWL) }),
    ]);
    expect(requests.map((request) => holdsPhoto(request?.body))).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    const [, bowlEdit, sideEdit, sideCreate, bowlCreate, recipe] = requests;
    expect(bowlEdit).toEqual({
      path: `/admin/products/${BOWL.id}`,
      method: 'PATCH',
      body: {
        slug: 'classic-salmon',
        nameEn: 'Classic Salmon',
        nameVi: 'Cá hồi truyền thống',
        descEn: 'Salmon on sushi rice.',
        descVi: 'Cá hồi trên cơm sushi.',
        priceVnd: 159000,
        isAvailable: true,
      },
    });
    expect([sideEdit?.body, sideCreate?.body]).toMatchObject([
      { kcal: 80 },
      { kind: 'SIDE', kcal: 80 },
    ]);
    expect(bowlCreate?.body).toMatchObject({
      kind: 'SIGNATURE_BOWL',
      recipe: [
        { ingredientId: RICE.id, portions: 1 },
        { ingredientId: SALMON.id, portions: 2 },
      ],
    });
    expect(recipe).toMatchObject({
      path: `/admin/products/${BOWL.id}/recipe`,
      method: 'PATCH',
      body: { recipe: BOWL.recipe },
    });
  });

  it("shows the recipe's kcal as quoteBowl computes it", () => {
    const quote = quoteBowl([RICE, SALMON, EDAMAME, SHOYU], BOWL.recipe);
    const shown = /<output [^>]*>([^<]*)<\/output>/.exec(
      render({ open: { dialog: 'recipe', item: BOWL } }),
    )?.[1];
    expect([shown, quote.ok && formatKcal(quote.kcal, 'en')]).toEqual([
      '525\u00a0kcal',
      '525\u00a0kcal',
    ]);
  });

  it('lists an archived ingredient in the recipe editor only while the recipe still holds it', () => {
    const editor = (recipe: typeof BOWL.recipe) =>
      dialogOf(render({ open: { dialog: 'recipe', item: { ...BOWL, recipe } } }));
    expect(editor(BOWL.recipe)).not.toContain('Tempura flakes');
    expect(editor([...BOWL.recipe, { ingredientId: GONE.id, portions: 1 }])).toContain(
      'Tempura flakes (Archived)',
    );
  });

  it('speaks Vietnamese', () => {
    expect(buttonsOf(render({ locale: 'vi' }), 'edamame')).toEqual([
      'Báo tạm hết',
      'Sửa',
      'Lưu trữ',
    ]);
  });

  it('sends the whole rendered edit of an unavailable, tagged ingredient back unchanged', async () => {
    const resting = { ...EDAMAME, isAvailable: false };
    const form = formDataOf(dialogOf(render({ open: { dialog: 'ingredient', item: resting } })));
    expect((await sentBy(ingredientRequest(resting, form)))?.body).toEqual({
      slug: 'edamame',
      nameEn: 'Edamame',
      nameVi: 'Đậu nành Nhật',
      category: 'TOPPING',
      kcalPerPortion: 60,
      priceVnd: 10000,
      portionGrams: 50,
      maxPortions: 3,
      tags: ['vegan', 'vegetarian'],
      isAvailable: false,
    });
  });

  it('opens the archive dialog on "Keep it", and a form dialog on no button', () => {
    const autofocused = (open: Open) =>
      [
        ...dialogOf(render({ open })).matchAll(/<button [^>]*data-autofocus="true"[^>]*>([^<]*)</g),
      ].map(([, label]) => label);
    expect([
      autofocused({ dialog: 'archive', item: EDAMAME }),
      autofocused({ dialog: 'archive', item: BOWL }),
      autofocused({ dialog: 'ingredient', item: EDAMAME }),
    ]).toEqual([['Keep it'], ['Keep it'], []]);
  });

  it('says what archiving an ingredient does, naming the signature bowls that hold it', () => {
    const body = (open: Open, locale: Locale = 'en') =>
      /<p class="text-muted">([^<]*)<\/p>/.exec(dialogOf(render({ open, locale })))?.[1];
    expect([
      body({ dialog: 'archive', item: EDAMAME }),
      body({ dialog: 'archive', item: EDAMAME }, 'vi'),
      body({ dialog: 'archive', item: GONE }),
      body({ dialog: 'archive', item: SIDE }),
    ]).toEqual([
      'Customers can no longer add it to a bowl, and you cannot bring it back here. Signature bowls that hold it keep it until you change their recipe. Bowls that hold it now: Classic Salmon.',
      'Khách không thể thêm nguyên liệu này vào bát nữa, và bạn không thể khôi phục tại đây. Các bát đặc trưng có nguyên liệu này vẫn giữ nó cho đến khi bạn sửa công thức. Các bát đang có nguyên liệu này: Cá hồi truyền thống.',
      'Customers can no longer add it to a bowl, and you cannot bring it back here. Signature bowls that hold it keep it until you change their recipe.',
      'It stops being sold for good, and you cannot bring it back here. Orders already placed keep it.',
    ]);
  });
});

describe('the catalog page', () => {
  const ADMIN: MeResponse = {
    id: '00000000-0000-4000-8000-0000000000a1',
    email: 'admin@dev.poke',
    name: 'Dev Admin',
    phone: null,
    role: 'ADMIN',
    locale: 'en',
    sandboxId: null,
  };

  const page = (user: MeResponse) => {
    visitor.session = { status: 'signed-in', user };
    const queryClient = new QueryClient();
    queryClient.setQueryData(catalogQuery(recordingClient().client, user.id).queryKey, CATALOG);
    return renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <QueryClientProvider client={queryClient}>
          <CatalogPage />
        </QueryClientProvider>
      </I18nProvider>,
    );
  };

  it("gives the real admin the write controls and a demo admin the banner instead, from the admin slot's session", () => {
    const shown = (html: string) => ({
      banner: html.includes('This demo admin can look through the catalog'),
      newIngredient: html.includes('>New ingredient</button>'),
      buttons: html.includes('<button'),
    });
    expect([
      shown(page(ADMIN)),
      shown(page({ ...ADMIN, sandboxId: '00000000-0000-4000-8000-000000000502' })),
    ]).toEqual([
      { banner: false, newIngredient: true, buttons: true },
      { banner: true, newIngredient: false, buttons: false },
    ]);
  });
});
