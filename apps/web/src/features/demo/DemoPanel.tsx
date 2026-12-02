import type { ErrorCode } from '@poke-life/contracts';
import { useState } from 'react';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { SessionState } from '../../shared/api/client.js';
import { homePathFor } from '../../shared/api/slot.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';

const DEMO_ERRORS: Partial<Record<ErrorCode, MessageKey>> = {
  DEMO_FULL: 'demo.error.DEMO_FULL',
  RATE_LIMITED: 'demo.error.RATE_LIMITED',
  UNAUTHENTICATED: 'demo.error.UNAUTHENTICATED',
};

const ADMIN_PATH = homePathFor('admin');

type Offer = 'try-demo' | 'open-admin' | null;

function demoOffer(session: SessionState): Offer {
  if (session.status === 'signed-out') return 'try-demo';
  if (session.status === 'signed-in' && session.user.sandboxId !== null) return 'open-admin';
  return null;
}

export function DemoPanel({ session }: { session: SessionState }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const offer = demoOffer(session);
  if (offer === null) return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setPopupBlocked(false);
    try {
      await action();
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : 'INTERNAL';
      setError(DEMO_ERRORS[code] ?? 'errors.generic');
    } finally {
      setBusy(false);
    }
  };

  const startDemo = async () => {
    await clientFor('customer').startDemo();
  };

  const openAdminView = async () => {
    await clientFor('customer').openDemoAdminSession();
    setPopupBlocked(window.open(ADMIN_PATH, '_blank') === null);
  };

  const tryDemo = offer === 'try-demo';
  return (
    <div data-testid="demo-panel" className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted">{t(tryDemo ? 'demo.intro' : 'demo.guestIntro')}</p>
      <button
        type="button"
        className={buttonClass()}
        disabled={busy}
        onClick={() => {
          void run(tryDemo ? startDemo : openAdminView);
        }}
      >
        {t(tryDemo ? 'demo.try' : 'demo.openAdmin')}
      </button>
      {popupBlocked && !tryDemo ? (
        <p role="status" className="text-sm">
          {t('demo.popupBlocked')}{' '}
          <a
            className="font-semibold text-brand-strong underline"
            href={ADMIN_PATH}
            target="_blank"
          >
            {t('demo.adminLink')}
          </a>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-muted">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
