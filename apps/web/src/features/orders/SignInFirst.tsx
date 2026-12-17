import { clientFor } from '../../shared/api/browser.js';
import type { SessionState } from '../../shared/api/client.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { panelClass } from '../../shared/ui/classes.js';
import { Field } from '../../shared/ui/Field.js';
import { AuthForm, formText } from '../auth/AuthForm.js';
import { DemoPanel } from '../demo/DemoPanel.js';

export function DemoEntry({ session }: { session: SessionState }) {
  return (
    <div className={`${panelClass} max-w-(--container-prose) p-5 empty:hidden lg:p-7`}>
      <DemoPanel session={session} />
    </div>
  );
}

export function SignInFirst({ session, intro }: { session: SessionState; intro: MessageKey }) {
  const { t } = useI18n();
  if (session.status === 'unknown')
    return <p className="min-h-svh text-muted">{t('session.loading')}</p>;
  return (
    <>
      <p className="max-w-(--container-prose) text-muted">{t(intro)}</p>
      <DemoEntry session={session} />
      <AuthForm
        title="auth.customerTitle"
        submit="auth.submitSignIn"
        besideDemo
        onSubmit={async (form) => {
          await clientFor('customer').login({
            email: formText(form, 'email'),
            password: formText(form, 'password'),
          });
        }}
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
  );
}
