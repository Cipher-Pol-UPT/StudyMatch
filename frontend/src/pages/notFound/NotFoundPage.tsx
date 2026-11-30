import { MapPinOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClass, EmptyState } from '../../studymatch-ui';
import './notFound.css';

export function NotFoundPage({ standalone = false }: { standalone?: boolean }) {
  const { t } = useTranslation();
  const content = (
    <EmptyState icon={MapPinOff} title={<h1 className="not-found__title">404 · {t('notFound.title')}</h1>}
      body={t('notFound.body')}
      action={<Link className={buttonClass({ variant: 'primary' })} to="/">{t('notFound.home')}</Link>} />
  );

  return standalone ? <main className="not-found">{content}</main> : content;
}
