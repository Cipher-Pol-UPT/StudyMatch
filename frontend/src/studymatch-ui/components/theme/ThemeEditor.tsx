import { Moon, RotateCcw, Sun } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../themes/ThemeContext';
import { HUE_RANGE, isDefaultTheme, LIGHTNESS_RANGE, SATURATION_RANGE, type ThemeMode, type ThemeSettings } from '../../themes/themes';
import { Button } from '../button/Button';
import { Segmented } from '../segmented/Segmented';
import './theme.css';

interface SliderProps {
  label: string;
  value: number;
  range: { min: number; max: number; step: number };
  shown: string;
  onChange: (value: number) => void;
}

function ThemeSlider({ label, value, range, shown, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="sm-theme-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{shown}</output>
      <input id={id} type="range" min={range.min} max={range.max} step={range.step} value={value}
        aria-valuetext={shown} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

const times = (value: number) => `${value.toFixed(2)}×`;
const degrees = (value: number) => `${value > 0 ? '+' : ''}${value}°`;

// TweakCN's HSL adjustments over StudyMatch's palette (#557): the app follows every move
export function ThemeEditor() {
  const { t } = useTranslation();
  const { theme, setTheme, resetTheme } = useTheme();
  const change = (field: keyof Omit<ThemeSettings, 'mode'>) => (value: number) => setTheme({ [field]: value });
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
      <ThemeSlider label={t('appearance.hue')} value={theme.hue} range={HUE_RANGE} shown={degrees(theme.hue)} onChange={change('hue')} />
      <ThemeSlider label={t('appearance.saturation')} value={theme.saturation} range={SATURATION_RANGE} shown={times(theme.saturation)} onChange={change('saturation')} />
      <ThemeSlider label={t('appearance.lightness')} value={theme.lightness} range={LIGHTNESS_RANGE} shown={times(theme.lightness)} onChange={change('lightness')} />
      <Button variant="ghost" size="sm" icon={RotateCcw} onClick={resetTheme} disabled={isDefaultTheme(theme)} className="sm-theme-editor__reset">
        {t('appearance.reset')}
      </Button>
    </div>
  );
}
