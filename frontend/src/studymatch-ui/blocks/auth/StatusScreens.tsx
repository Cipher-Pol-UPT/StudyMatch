import { Lock,MailCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormFeedbackProps } from '../../../types/forms';
import { Button } from '../../components/button/Button';
import { Banner } from '../../components/overlay/Banner';
import type { IconComponent } from '../../utils/shared';
import { useFormFeedback } from '../../utils/useFormFeedback';
import './auth.css';
const TONES = {
  violet: ['var(--sm-tint-lavender)', 'var(--sm-violet-ink)'],
  danger: ['var(--sm-danger-50)', 'var(--sm-danger)'],
} as const;
export interface AuthStatusProps { icon: IconComponent; title: ReactNode; children?: ReactNode; actions?: ReactNode; tone?: keyof typeof TONES }
// the icon in its box, the title, the text, then links and buttons in their own row with room above (#651)
export function AuthStatus({ icon: Icon, title, children, actions, tone = 'violet' }: AuthStatusProps) {
  const [background, color] = TONES[tone];
  return <div className="sm-auth__status" role="status">
    <div className="sm-auth__status-art sm-auth__status-art--plain" style={{ background, color }}><Icon size={40} strokeWidth={1.75} aria-hidden /></div>
    <h2 className="sm-auth__title">{title}</h2>
    {children && <div className="sm-auth__subtitle">{children}</div>}
    {actions && <div className="sm-auth__actions">{actions}</div>}
  </div>;
}
export interface CheckEmailProps extends FormFeedbackProps { email: string; onSubmit?: () => Promise<void>; onBack?: () => void; canResend?: boolean }
export function CheckEmail({ email, onSubmit, onBack, canResend = false, fieldErrors }: CheckEmailProps) {
  const { t } = useTranslation(); const feedback = useFormFeedback(fieldErrors);
  const actions = (onSubmit || onBack) && <>
    {onSubmit && <Button disabled={!canResend} loading={feedback.busy} onClick={() => void feedback.submit(onSubmit)}>{t('auth.resend')}</Button>}
    {onBack && <Button variant="secondary" onClick={onBack}>{t('common.back')}</Button>}
  </>;
  return <AuthStatus icon={MailCheck} title={t('auth.checkEmail')} actions={actions}>
    <p>{email}</p>{feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
    {feedback.fieldError('email') && <p role="alert">{feedback.fieldError('email')}</p>}
  </AuthStatus>;
}
export interface BlockedNoticeProps { message?: ReactNode; contact?: { label: string; href: string }; onBack?: () => void }
export function BlockedNotice({ message, contact, onBack }: BlockedNoticeProps) {
  const { t } = useTranslation();
  const actions = (contact || onBack) && <>
    {contact && <a className="sm-auth__link" href={contact.href}>{contact.label}</a>}
    {onBack && <Button variant="secondary" onClick={onBack}>{t('common.back')}</Button>}
  </>;
  return <AuthStatus icon={Lock} tone="danger" title={t('accountStatuses.BLOCKED')} actions={actions}>{message}</AuthStatus>;
}
export interface VerifyEmailProps extends FormFeedbackProps { token: string; onSubmit: (token: string) => Promise<void> }
export function VerifyEmail({ token, onSubmit, fieldErrors }: VerifyEmailProps) {
  const { t } = useTranslation(); const feedback = useFormFeedback(fieldErrors);
  return <AuthStatus icon={MailCheck} title={t('auth.verifyEmail')}
    actions={<Button loading={feedback.busy} onClick={() => void feedback.submit(() => onSubmit(token))}>{t('common.confirm')}</Button>}>
    {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
    {feedback.fieldError('token') && <p role="alert">{feedback.fieldError('token')}</p>}
  </AuthStatus>;
}
