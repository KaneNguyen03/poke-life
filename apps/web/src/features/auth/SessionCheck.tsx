import { meResponseSchema } from '@poke-life/contracts';
import { useState } from 'react';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { errorMessageKey } from './error-message.js';
import { useSession, useSlotClient } from './session.js';

type CheckResult = { ok: true; email: string; time: string } | { ok: false; error: MessageKey };

export function SessionCheck() {
  const { t, locale } = useI18n();
  const client = useSlotClient();
  const session = useSession(client);
  const [result, setResult] = useState<CheckResult | null>(null);

  if (session.status !== 'signed-in')
    return session.status === 'signed-out' ? (
      <p className="text-sm text-muted">{t('session.signedOut')}</p>
    ) : null;

  const check = async () => {
    try {
      const me = await client.request('/me', meResponseSchema);
      setResult({ ok: true, email: me.email, time: new Date().toLocaleTimeString(locale) });
    } catch (error) {
      setResult({ ok: false, error: errorMessageKey(error) });
    }
  };

  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <button
        type="button"
        className={buttonClass('quiet')}
        onClick={() => {
          void check();
        }}
      >
        {t('session.check')}
      </button>
      {result ? (
        <p role="status" data-testid="session-check" className="text-sm text-muted">
          {result.ok
            ? t('session.checked', { email: result.email, time: result.time })
            : t(result.error)}
        </p>
      ) : null}
    </div>
  );
}
