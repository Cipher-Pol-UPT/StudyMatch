import { Minus,Plus } from 'lucide-react';
import { useEffect,useId,useRef,useState,type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { cx } from '../../utils/cx';
import { useControllableState } from '../../utils/shared';
import './inputs.css';

export interface NumberStepperProps {
  label: ReactNode;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: ReactNode;
  hint?: ReactNode;
  // shown instead of the hint, like a field's error
  error?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export function NumberStepper({ label, value, defaultValue = 0, onValueChange, min = -Infinity, max = Infinity, step = 1, unit, hint, error, disabled, className }: NumberStepperProps) {
  useTranslation();
  const id = useId();
  const [n, setN] = useControllableState(value, defaultValue, onValueChange);
  // what's being typed, null when not typing; only a whole number in range reaches the form
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (x: number) => Math.min(max, Math.max(min, x));
  const step_ = (x: number) => { setDraft(null); setN(clamp(x)); };
  const typed = draft === null || draft.trim() === '' ? null : Number(draft);
  const typedError = draft === null ? undefined
    : typed === null ? i18n.t('validation.NOT_NULL')
      : !Number.isInteger(typed) ? i18n.t('validation.WHOLE_NUMBER')
        : typed < min ? i18n.t('validation.MIN', { value: min })
          : typed > max ? i18n.t('validation.MAX', { value: max }) : undefined;
  const shownError = error || typedError;
  // a wrong value stays in the field with its error, and its form isn't sent until it's fixed: the form's own submit
  // never runs (React's handler sits higher up), and the field gets the focus back
  const input = useRef<HTMLInputElement>(null);
  const invalid = typedError !== undefined;
  useEffect(() => {
    const form = input.current?.form;
    if (!invalid || !form) return;
    const block = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      input.current?.focus();
    };
    form.addEventListener('submit', block);
    return () => form.removeEventListener('submit', block);
  }, [invalid]);
  return (
    <div className={cx('sm-stepper', disabled && 'sm-stepper--disabled', !!shownError && 'sm-stepper--error', className)}>
      <div className="sm-stepper__text">
        <label className="sm-stepper__label" id={`${id}-label`} htmlFor={id}>
          {label}
        </label>
        {(shownError || hint) && <span className="sm-stepper__hint" id={`${id}-hint`} role={shownError ? 'alert' : undefined}>{shownError || hint}</span>}
      </div>
      <div className="sm-stepper__control">
        <button type="button" tabIndex={-1} aria-label={i18n.t('ui.decrease')} disabled={disabled || n <= min} onClick={() => step_(n - step)}>
          <Minus size={16} strokeWidth={2.5} />
        </button>
        <span className="sm-stepper__value">
          <input
            ref={input}
            id={id}
            type="text"
            inputMode="numeric"
            role="spinbutton"
            size={Math.max(2, String(Number.isFinite(max) ? max : n).length)}
            value={draft ?? String(n)}
            disabled={disabled}
            aria-disabled={disabled || undefined}
            aria-describedby={shownError || hint ? `${id}-hint` : undefined}
            aria-invalid={shownError ? true : undefined}
            aria-valuenow={n}
            aria-valuemin={Number.isFinite(min) ? min : undefined}
            aria-valuemax={Number.isFinite(max) ? max : undefined}
            onChange={(e) => {
              // a minus only where the range has negative numbers
              const raw = e.target.value.replace(min < 0 ? /[^\d-]/g : /\D/g, '');
              setDraft(raw);
              const x = Number(raw);
              if (raw.trim() !== '' && Number.isInteger(x) && x >= min && x <= max) setN(x);
            }}
            // leaving the field keeps a wrong value and its error, so nothing changes behind the teacher's back
            onBlur={() => { if (typedError === undefined) setDraft(null); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                step_(n + step);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                step_(n - step);
              } else if (e.key === 'Home' && Number.isFinite(min)) {
                e.preventDefault();
                step_(min);
              } else if (e.key === 'End' && Number.isFinite(max)) {
                e.preventDefault();
                step_(max);
              } else if (e.key === 'Enter') {
                // Enter sends the form only with a valid value, and never the one from before
                if (typedError !== undefined) e.preventDefault();
                else setDraft(null);
              }
            }}
          />
          {unit && <small>{unit}</small>}
        </span>
        <button type="button" tabIndex={-1} aria-label={i18n.t('ui.increase')} disabled={disabled || n >= max} onClick={() => step_(n + step)}>
          <Plus size={16} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
