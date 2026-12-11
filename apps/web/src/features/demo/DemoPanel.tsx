import type { ErrorCode } from '@poke-life/contracts';
import { useState } from 'react';
import { ApiError } from '../../shared/api/api-error.js';
import { clientFor } from '../../shared/api/browser.js';
import type { SessionState } from '../../shared/api/client.js';
import { homePathFor } from '../../shared/api/slot.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';

const DEMO_ERRORS: Partial<Record<ErrorCode, MessageKey>> = {
  DEMO_FULL: 'demo.error.DEMO_FULL',
  RATE_LIMITED: 'demo.error.RATE_LIMITED',
  UNAUTHENTICATED: 'demo.error.UNAUTHENTICATED',
};

const ADMIN_PATH = homePathFor('admin');

type Offer = 'try-demo' | 'open-admin';

interface DemoOutcome {
  error: MessageKey | null;
  popupBlocked: boolean;
}

const NO_OUTCOME: DemoOutcome = { error: null, popupBlocked: false };

function demoOffer(session: SessionState): Offer | null {
  if (session.status === 'signed-out') return 'try-demo';
  if (session.status === 'signed-in' && session.user.sandboxId !== null) return 'open-admin';
  return null;
}

export function demoErrorKey(failure: unknown): MessageKey {
  const code = failure instanceof ApiError ? failure.code : 'INTERNAL';
  return DEMO_ERRORS[code] ?? 'errors.generic';
}

async function startDemo(): Promise<DemoOutcome> {
  await clientFor('customer').startDemo();
  return NO_OUTCOME;
}

export async function openAdminView(): Promise<DemoOutcome> {
  await clientFor('customer').openDemoAdminSession();
  return { error: null, popupBlocked: window.open(ADMIN_PATH, '_blank') === null };
}

export function DemoPanel({ session }: { session: SessionState }) {
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState(NO_OUTCOME);
  const offer = demoOffer(session);
  if (offer === null) return null;

  const run = async (action: () => Promise<DemoOutcome>) => {
    setBusy(true);
    setOutcome(NO_OUTCOME);
    try {
      setOutcome(await action());
    } catch (failure) {
      setOutcome({ error: demoErrorKey(failure), popupBlocked: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DemoActions
      offer={offer}
      busy={busy}
      outcome={outcome}
      onAct={() => {
        void run(offer === 'try-demo' ? startDemo : openAdminView);
      }}
    />
  );
}

export function DemoActions({
  offer,
  busy,
  outcome,
  onAct,
}: {
  offer: Offer;
  busy: boolean;
  outcome: DemoOutcome;
  onAct: () => void;
}) {
  const { t } = useI18n();
  const tryDemo = offer === 'try-demo';
  return (
    <div data-testid="demo-panel" className="flex flex-col items-start gap-4">
      <p>{t(tryDemo ? 'demo.intro' : 'demo.guestIntro')}</p>
      <button
        type="button"
        className={
          tryDemo ? `${buttonClass()} ${iconClass('arrow', 'after')}` : buttonClass('quiet')
        }
        disabled={busy}
        onClick={onAct}
      >
        {t(tryDemo ? 'demo.try' : 'demo.openAdmin')}
      </button>
      {outcome.popupBlocked && !tryDemo ? (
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
      {outcome.error ? (
        <p role="alert" className="text-sm text-muted">
          {t(outcome.error)}
        </p>
      ) : null}
    </div>
  );
}
