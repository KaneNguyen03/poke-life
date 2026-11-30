import { Link, useNavigate } from 'react-router';
import { homePathFor } from '../../shared/api/slot.js';
import { useI18n } from '../../shared/i18n/i18n.js';
import { Field } from '../../shared/ui/Field.js';
import { AuthForm, formText } from './AuthForm.js';
import { useSlotClient } from './session.js';

export function SignInPage() {
  const { t } = useI18n();
  const client = useSlotClient();
  const navigate = useNavigate();
  const isAdmin = client.slot === 'admin';

  return (
    <AuthForm
      title={isAdmin ? 'auth.adminTitle' : 'auth.customerTitle'}
      submit="auth.submitSignIn"
      onSubmit={async (form) => {
        await client.login({
          email: formText(form, 'email'),
          password: formText(form, 'password'),
        });
        await navigate(homePathFor(client.slot));
      }}
      footer={
        isAdmin ? undefined : (
          <>
            {t('auth.noAccount')}{' '}
            <Link className="font-semibold text-brand-strong underline" to="/register">
              {t('auth.toRegister')}
            </Link>
          </>
        )
      }
    >
      <Field label={t('auth.email')} name="email" type="email" autoComplete="username" required />
      <Field
        label={t('auth.password')}
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
    </AuthForm>
  );
}
