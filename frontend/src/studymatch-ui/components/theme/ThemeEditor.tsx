import { ChevronDown, Moon, Sun } from 'lucide-react';
import { useId, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cx } from '../../utils/cx';
import { useTheme } from '../../themes/ThemeContext';
import { DARK_PALETTE, LIGHT_PALETTE } from '../../themes/palette';
import { adjustColour, HUE_RANGE, LIGHTNESS_RANGE, SATURATION_RANGE, THEME_PRESETS, type ThemeMode, type ThemePreset, type ThemeSettings } from '../../themes/themes';
import { Segmented } from '../segmented/Segmented';
import './theme.css';

interface SliderProps {
  label: string;
  value: number;
  range: { min: number; max: number; step: number };
  unit: string;
  onChange: (value: number) => void;
}

// TweakCN's SliderWithInput: the label, the slider, and a number box that follows it
function ThemeSlider({ label, value, range, unit, onChange }: SliderProps) {
  const id = useId();
  const [typed, setTyped] = useState(String(value));
  // a slider move or a preset changes the value: the box shows it, without an effect
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setTyped(String(value));
  }
  const type = (event: ChangeEvent<HTMLInputElement>) => {
    setTyped(event.target.value);
    const number = Number.parseFloat(event.target.value.replace(',', '.'));
    if (!Number.isNaN(number)) onChange(Math.max(range.min, Math.min(range.max, number)));
  };
  return (
    <div className="sm-theme-slider">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={range.min} max={range.max} step={range.step} value={value}
        onChange={(event) => onChange(Number(event.target.value))} />
      <input type="number" aria-label={label} min={range.min} max={range.max} step={range.step} value={typed}
        onChange={type} onBlur={() => setTyped(String(value))} />
      <span className="sm-theme-slider__unit" aria-hidden>{unit}</span>
    </div>
  );
}

// TweakCN's HslPresetButton: the accent and the spark, turned by the preset, on the turned canvas
function PresetButton({ preset, mode, selected, onClick }: { preset: ThemePreset; mode: ThemeMode; selected: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const base = mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
  const preview = (token: keyof typeof base) => adjustColour(base[token], preset);
  const label = preset.id.startsWith('H(') ? preset.id : t(`appearance.presets.${preset.id}`);
  return (
    <button type="button" className={cx('sm-theme-preset', selected && 'sm-theme-preset--selected')} onClick={onClick}
      aria-label={label} aria-pressed={selected} title={label} style={{ background: preview('--sm-canvas') }}>
      <i style={{ background: preview('--sm-violet') }} />
      <i style={{ background: preview('--sm-spark') }} />
    </button>
  );
}

// TweakCN's HSL adjustments over StudyMatch's palette (#557): the app follows every move
export function ThemeEditor() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const change = (field: keyof Omit<ThemeSettings, 'mode'>) => (value: number) => setTheme({ [field]: value });
  const isSelected = (preset: ThemePreset) => preset.hue === theme.hue && preset.saturation === theme.saturation && preset.lightness === theme.lightness;
  return (
    <div className="sm-theme-editor">
      <Segmented<ThemeMode>
        label={t('appearance.mode')}
        value={theme.mode}
        onValueChange={(mode) => setTheme({ mode })}
        options={[
          { value: 'light', label: t('appearance.modes.light'), icon: Sun },
          { value: 'dark', label: t('appearance.modes.dark'), icon: Moon },
        ]}
        block
      />
      <div>
        <div className={cx('sm-theme-presets', expanded && 'sm-theme-presets--expanded')} role="group" aria-label={t('appearance.presetsLabel')}>
          {THEME_PRESETS.map((preset) => (
            <PresetButton key={preset.id} preset={preset} mode={theme.mode} selected={isSelected(preset)}
              onClick={() => setTheme({ hue: preset.hue, saturation: preset.saturation, lightness: preset.lightness })} />
          ))}
        </div>
        <button type="button" className="sm-theme-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? t('appearance.hidePresets') : t('appearance.morePresets')}
          <ChevronDown size={16} aria-hidden />
        </button>
      </div>
      <div className="sm-theme-sliders">
        <ThemeSlider label={t('appearance.hue')} value={theme.hue} range={HUE_RANGE} unit="deg" onChange={change('hue')} />
        <ThemeSlider label={t('appearance.saturation')} value={theme.saturation} range={SATURATION_RANGE} unit="x" onChange={change('saturation')} />
        <ThemeSlider label={t('appearance.lightness')} value={theme.lightness} range={LIGHTNESS_RANGE} unit="x" onChange={change('lightness')} />
      </div>
    </div>
  );
}
