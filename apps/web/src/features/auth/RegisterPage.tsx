import { Link, useNavigate } from 'react-router';
import { useI18n } from '../../shared/i18n/i18n.js';
import { Field } from '../../shared/ui/Field.js';
import { AuthForm, formText } from './AuthForm.js';
import { useSlotClient } from './session.js';

export function RegisterPage() {
  const { t } = useI18n();
  const client = useSlotClient();
  const navigate = useNavigate();

  return (
    <AuthForm
      title="auth.registerTitle"
      submit="auth.submitRegister"
      onSubmit={async (form) => {
        await client.register({
          name: formText(form, 'name'),
          email: formText(form, 'email'),
          password: formText(form, 'password'),
        });
        await navigate('/');
      }}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link className="font-semibold text-brand-strong underline" to="/login">
            {t('auth.toSignIn')}
          </Link>
        </>
      }
    >
      <Field label={t('auth.name')} name="name" autoComplete="name" maxLength={100} required />
      <Field label={t('auth.email')} name="email" type="email" autoComplete="email" required />
      <Field
        label={t('auth.password')}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        maxLength={128}
        hint={t('auth.passwordHint')}
        required
      />
    </AuthForm>
  );
}
