import { useLayoutEffect,useRef,useState,type KeyboardEvent,type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { nextIndex,useControllableState,type IconComponent } from '../../utils/shared';
import './segmented.css';

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: ReactNode;
  icon?: IconComponent;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string | number> {
  options: SegmentedOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
  dark?: boolean;
  block?: boolean;
  className?: string;
}

export function Segmented<T extends string | number>({ options, value, defaultValue, onValueChange, label, size = 'md', dark, block, className }: SegmentedProps<T>) {
  const [current, setCurrent] = useControllableState<T>(value, defaultValue ?? options[0]?.value, onValueChange);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = options.findIndex((o) => o.value === current);

  // one thumb under the selected option that slides with CSS. A framer layoutId thumb kept a dialog's
  // exit from finishing after the option changed, leaving its invisible scrim over the page (#557)
  const [thumb, setThumb] = useState<{ x: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const button = refs.current[selectedIndex];
    if (!button) { setThumb(null); return; }
    const place = () => setThumb({ x: button.offsetLeft, width: button.offsetWidth });
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(button);
    if (button.parentElement) observer.observe(button.parentElement);
    return () => observer.disconnect();
  }, [selectedIndex, options.length]);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const n = nextIndex(e.key, index, options.length);
    if (n < 0) return;
    e.preventDefault();
    let i = n;
    for (let step = 0; step < options.length && options[i].disabled; step++) i = nextIndex(e.key === 'ArrowLeft' ? 'ArrowLeft' : 'ArrowRight', i, options.length);
    setCurrent(options[i].value);
    refs.current[i]?.focus();
  };

  return (
    <div className={cx('sm-seg', size === 'sm' && 'sm-seg--sm', dark && 'sm-seg--dark', block && 'sm-seg--block', className)} role="radiogroup" aria-label={label}>
      {thumb && <i className="sm-seg__thumb" style={{ width: thumb.width, transform: `translateX(${thumb.x}px)` }} aria-hidden />}
      {options.map((o, i) => {
        const selected = o.value === current;
        const Icon = o.icon;
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={o.disabled}
            onClick={() => setCurrent(o.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
          >
            {Icon && <Icon size={16} strokeWidth={2.25} aria-hidden />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
