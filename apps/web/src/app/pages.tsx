import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { useI18n } from '../shared/i18n/i18n.js';
import { buttonClass } from '../shared/ui/Field.js';

export function SessionLoading() {
  const { t } = useI18n();
  return <p className="text-muted">{t('session.loading')}</p>;
}

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <section className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold">{t('notFound.title')}</h1>
      <Link className={buttonClass('quiet')} to="/">
        {t('notFound.back')}
      </Link>
    </section>
  );
}

export function RouteErrorPage() {
  const { t } = useI18n();
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  return (
    <section role="alert" className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-10">
      <h1 className="text-3xl font-semibold">{t('errors.generic')}</h1>
      <Link className={buttonClass('quiet')} to="/" reloadDocument>
        {t('notFound.back')}
      </Link>
    </section>
  );
}
