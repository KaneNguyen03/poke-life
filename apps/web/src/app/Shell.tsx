import { Outlet } from 'react-router';
import { ChatDrawer } from '../features/chat/ChatDrawer.js';
import { useI18n } from '../shared/i18n/i18n.js';
import { Header } from './Header.js';

export function Shell() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-surface font-semibold shadow-(--shadow-lg) focus:not-sr-only focus:absolute focus:top-2 focus:left-gutter focus:inline-flex focus:min-h-11 focus:items-center focus:px-5"
      >
        {t('nav.skipToContent')}
      </a>
      <Header />
      <main
        id="main"
        className="mx-auto flex w-full max-w-page flex-1 flex-col gap-6 px-gutter py-10 md:px-gutter-lg"
      >
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-page px-gutter py-6 text-xs text-muted md:px-gutter-lg">
        {t('footer.photos')}
      </footer>
      <ChatDrawer />
    </div>
  );
}
