import { useState, type SubmitEvent, type ReactNode } from 'react';
import { useI18n } from '../../shared/i18n/i18n.js';
import type { MessageKey } from '../../shared/i18n/messages.js';
import { cardClass } from '../../shared/ui/classes.js';
import { buttonClass } from '../../shared/ui/Field.js';
import { iconClass } from '../../shared/ui/Icon.js';
import { errorMessageKey } from './error-message.js';

interface AuthFormProps {
  title: MessageKey;
  submit: MessageKey;
  onSubmit: (form: FormData) => Promise<void>;
  children: ReactNode;
  footer?: ReactNode;
  besideDemo?: boolean;
}

export function AuthForm({ title, submit, onSubmit, children, footer, besideDemo }: AuthFormProps) {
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

  const Heading = besideDemo ? 'h2' : 'h1';
  return (
    <section
      className={`${cardClass()} w-full max-w-md p-5 wrap-break-word lg:p-7 ${besideDemo ? '' : 'mx-auto'}`}
    >
      <Heading className="mb-5 text-2xl lg:text-3xl">{t(title)}</Heading>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        {children}
        {error ? (
          <p
            role="alert"
            className={`${iconClass('info')} flex items-start gap-1.5 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger`}
          >
            {t(error)}
          </p>
        ) : null}
        <button
          type="submit"
          className={`${buttonClass(besideDemo ? 'quiet' : 'primary')} mt-1`}
          disabled={pending}
        >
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
