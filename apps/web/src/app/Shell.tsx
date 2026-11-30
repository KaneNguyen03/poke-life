import { Outlet } from 'react-router';
import { useI18n } from '../shared/i18n/i18n.js';
import { Header } from './Header.js';

export function Shell() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('nav.skipToContent')}
      </a>
      <Header />
      <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10">
        <Outlet />
      </main>
    </div>
  );
}
