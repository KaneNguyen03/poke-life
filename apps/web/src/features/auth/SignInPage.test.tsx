import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterAll, describe, expect, it } from 'vitest';
import { clientFor } from '../../shared/api/browser.js';
import { I18nProvider } from '../../shared/i18n/i18n.js';
import { headingsOfLevelOne, solidActions } from '../checkout/test-orders.js';
import { RegisterPage } from './RegisterPage.js';
import { SignInPage } from './SignInPage.js';

const renderAt = (pathname: string, page: ReactNode) =>
  renderToStaticMarkup(
    <I18nProvider initialLocale="en">
      <MemoryRouter initialEntries={[pathname]}>{page}</MemoryRouter>
    </I18nProvider>,
  );

describe('the one main action of the sign-in and register pages (design §7.4.1)', () => {
  afterAll(() => {
    clientFor('customer').close();
    clientFor('admin').close();
  });

  it('is "Sign in" on /login and /admin/login, and "Create account" on /register', () => {
    expect([
      solidActions(renderAt('/login', <SignInPage />)),
      solidActions(renderAt('/admin/login', <SignInPage />)),
      solidActions(renderAt('/register', <RegisterPage />)),
    ]).toEqual([['Sign in'], ['Sign in'], ['Create account']]);
  });

  it('has one h1 on each page, the form’s title', () => {
    expect([
      headingsOfLevelOne(renderAt('/login', <SignInPage />)),
      headingsOfLevelOne(renderAt('/admin/login', <SignInPage />)),
      headingsOfLevelOne(renderAt('/register', <RegisterPage />)),
    ]).toEqual([['Sign in'], ['Admin sign-in'], ['Create an account']]);
  });
});
