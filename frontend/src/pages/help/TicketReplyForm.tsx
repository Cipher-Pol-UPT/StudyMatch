import { Send } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Banner, Button, Card, Textarea, useFormFeedback } from '../../studymatch-ui';
import { TEXT_MAX } from './NewTicketForm';

interface TicketReplyFormProps {
  // sends the reply, already trimmed; the box empties once it went
  onSend: (text: string) => Promise<void>;
  placeholder: string;
  submitLabel: string;
  // notes above the box, like a resolved ticket opening again
  children?: ReactNode;
}

// the reply box under a ticket's thread, for whoever asked (#363, #367) and for the helpdesk (#365)
export function TicketReplyForm({ onSend, placeholder, submitLabel, children }: TicketReplyFormProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback();
  const [text, setText] = useState('');

  async function send() {
    await onSend(text.trim());
    setText('');
  }

  return (
    <Card className="help-reply">
      <form noValidate onSubmit={event => { event.preventDefault(); void feedback.submit(send); }}>
        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
        {children}
        <Textarea label={t('help.reply')} value={text} maxLength={TEXT_MAX} showCount rows={3} disabled={feedback.busy}
          placeholder={placeholder} error={feedback.fieldError('text')} onChange={event => setText(event.target.value)} />
        <div className="help-form__actions">
          <Button type="submit" icon={Send} loading={feedback.busy} disabled={!text.trim()}>{submitLabel}</Button>
        </div>
      </form>
    </Card>
  );
}
