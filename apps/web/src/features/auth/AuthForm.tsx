import { useState, type SubmitEvent, type ReactNode } from 'react';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { errorMessageKey } from './error-message.js';

interface AuthFormProps {
  title: MessageKey;
  submit: MessageKey;
  onSubmit: (form: FormData) => Promise<void>;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthForm({ title, submit, onSubmit, children, footer }: AuthFormProps) {
  const { t } = useI18n();
  const [error, setError] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSubmit(new FormData(event.currentTarget));
    } catch (caught) {
      setError(errorMessageKey(caught));
      setPending(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-(--shadow-sm)">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight">{t(title)}</h1>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        {children}
        {error ? (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {t(error)}
          </p>
        ) : null}
        <button type="submit" className={buttonClass()} disabled={pending}>
          {pending ? t('auth.submitting') : t(submit)}
        </button>
      </form>
      {footer ? <p className="mt-4 text-sm text-muted">{footer}</p> : null}
    </section>
  );
}

export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}
