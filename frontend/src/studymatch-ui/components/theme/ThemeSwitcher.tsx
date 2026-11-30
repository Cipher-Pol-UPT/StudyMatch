import { Palette, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../themes/ThemeContext';
import { Button, IconButton } from '../button/Button';
import { Dialog } from '../overlay/Dialog';
import { ThemeEditor } from './ThemeEditor';

export function ThemeSwitcher() {
  const { t } = useTranslation();
  const { resetTheme } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton icon={Palette} label={t('appearance.title')} variant="ghost" size="sm" onClick={() => setOpen(true)} />
      <Dialog open={open} onClose={() => setOpen(false)} title={t('appearance.title')} description={t('appearance.description')} className="sm-theme-dialog"
        footer={<>
          <Button variant="secondary" icon={RotateCcw} onClick={resetTheme}>{t('appearance.reset')}</Button>
          <Button onClick={() => setOpen(false)}>{t('appearance.done')}</Button>
        </>}>
        <ThemeEditor />
      </Dialog>
    </>
  );
}
