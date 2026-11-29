import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DegreeRequest } from '../../../types/degrees';
import type { FormFeedbackProps } from '../../../types/forms';
import { Button } from '../../components/button/Button';
import { TextField } from '../../components/field/TextField';
import { NumberStepper } from '../../components/inputs/NumberStepper';
import { Banner } from '../../components/overlay/Banner';
import { Dialog } from '../../components/overlay/Dialog';
import { useFormFeedback } from '../../utils/useFormFeedback';
import { FormFields } from '../FormFields';

// title and submitLabel are i18n keys; name fills the field when an existing category is renamed
export interface CategoryDialogProps extends FormFeedbackProps {
  open: boolean; title: string; submitLabel: string; name?: string;
  onClose: () => void; onSubmit: (name: string) => Promise<void>;
}
export function CategoryDialog({ open, title, submitLabel, name, onClose, onSubmit, fieldErrors }: CategoryDialogProps) {
  const { t } = useTranslation();
  if (!open) return null;
  return <Dialog open={open} onClose={onClose} title={t(title)}>
    <FormFields fields={[{ name: 'name', label: 'fields.name', value: name }]} submitLabel={submitLabel} fieldErrors={fieldErrors}
      codeFields={{ CATEGORY_ALREADY_EXISTS: 'name' }}
      onCancel={onClose} onSubmit={v => onSubmit(v.name.trim())} />
  </Dialog>;
}

// the backend's limits on a degree's curricular years
const YEARS_MIN = 1;
const YEARS_MAX = 6;

// title and submitLabel are i18n keys; name and curricularYears come with a degree being renamed, its years then stay locked
export interface DegreeDialogProps extends FormFeedbackProps {
  open: boolean; title: string; submitLabel: string; name?: string; curricularYears?: number;
  onClose: () => void; onSubmit: (degree: DegreeRequest) => Promise<void>;
}
export function DegreeDialog({ open, title, ...form }: DegreeDialogProps) {
  const { t } = useTranslation();
  if (!open) return null;
  return <Dialog open={open} onClose={form.onClose} title={t(title)}>
    <DegreeForm {...form} />
  </Dialog>;
}

// mounted with the dialog, so each opening starts from the given values
function DegreeForm({ submitLabel, name, curricularYears, onClose, onSubmit, fieldErrors }: Omit<DegreeDialogProps, 'open' | 'title'>) {
  const { t } = useTranslation();
  const feedback = useFormFeedback(fieldErrors, { DEGREE_ALREADY_EXISTS: 'name' });
  const [value, setValue] = useState(name ?? '');
  const [years, setYears] = useState(curricularYears ?? 3);
  const locked = curricularYears !== undefined;
  return <form className="sm-auth__form" noValidate onSubmit={event => {
    event.preventDefault(); void feedback.submit(() => onSubmit({ name: value.trim(), curricularYears: years }));
  }}>
    {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
    <TextField label={t('fields.name')} value={value} maxLength={100} disabled={feedback.busy} error={feedback.fieldError('name')}
      onChange={event => setValue(event.target.value)} />
    <NumberStepper label={t('catalogue.curricularYears')} value={years} min={YEARS_MIN} max={YEARS_MAX} disabled={locked || feedback.busy}
      hint={t(locked ? 'catalogue.yearsLocked' : 'catalogue.yearsHint', { min: YEARS_MIN, max: YEARS_MAX })}
      error={feedback.fieldError('curricularYears')} onValueChange={setYears} />
    <Button type="submit" loading={feedback.busy}>{t(submitLabel)}</Button>
    <Button variant="secondary" onClick={onClose} disabled={feedback.busy}>{t('common.cancel')}</Button>
  </form>;
}
