import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { contactSupport } from '../../api/support';
import { AuthStatus, Banner, Button, Select, Textarea, TextField, useFormFeedback } from '../../studymatch-ui';
import { TicketCategory } from '../../types/enums';
import { SUBJECT_MAX, TEXT_MAX } from '../help/NewTicketForm';

// as the backend allows (Ticket.MAX_EMAIL_LENGTH)
const EMAIL_MAX = 254;

// Contact support (#367), for someone who can't log in: the same ticket as Help, with an email the private link goes to
export function ContactSupport({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const feedback = useFormFeedback();
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<TicketCategory | ''>('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [sent, setSent] = useState(false);
  const ready = email.trim() !== '' && category !== '' && subject.trim() !== '' && description.trim() !== '';

  async function send() {
    if (category === '') return;
    await contactSupport({ email: email.trim(), category, subject: subject.trim(), description: description.trim() });
    setSent(true);
  }

  if (sent) {
    return (
      <AuthStatus icon={MailCheck} title={t('support.sent')}>
        <p>{t('support.sentBody', { email: email.trim() })}</p>
        <Button onClick={onBack}>{t('support.backToLogin')}</Button>
      </AuthStatus>
    );
  }

  return (
    <form className="sm-auth__form" noValidate onSubmit={event => { event.preventDefault(); void feedback.submit(send); }}>
      <h2 className="sm-auth__title">{t('support.title')}</h2>
      <p className="sm-auth__muted">{t('support.intro')}</p>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <TextField label={t('support.email')} type="email" autoComplete="email" value={email} maxLength={EMAIL_MAX} required disabled={feedback.busy}
        hint={t('support.emailHint')} error={feedback.fieldError('email')} onChange={event => setEmail(event.target.value)} />
      <Select label={t('help.category')} value={category} placeholder={t('help.pickCategory')} required disabled={feedback.busy}
        error={feedback.fieldError('category')} options={TicketCategory.map(value => ({ value, label: t(`help.categories.${value}`) }))}
        onChange={event => setCategory(event.target.value as TicketCategory)} />
      <TextField label={t('help.subject')} value={subject} maxLength={SUBJECT_MAX} required disabled={feedback.busy}
        placeholder={t('help.subjectPlaceholder')} error={feedback.fieldError('subject')} onChange={event => setSubject(event.target.value)} />
      <Textarea label={t('help.description')} value={description} maxLength={TEXT_MAX} showCount rows={5} required disabled={feedback.busy}
        placeholder={t('help.descriptionPlaceholder')} error={feedback.fieldError('description')} onChange={event => setDescription(event.target.value)} />
      <Button type="submit" loading={feedback.busy} disabled={!ready}>{t('help.send')}</Button>
      <Button variant="secondary" onClick={onBack} disabled={feedback.busy}>{t('common.back')}</Button>
    </form>
  );
}
