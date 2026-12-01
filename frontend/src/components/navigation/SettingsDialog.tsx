import { useTranslation } from 'react-i18next';
import { Dialog } from '../../studymatch-ui';
import { LanguagePicker } from './LanguagePicker';

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('nav.settings')} size="sm">
      <LanguagePicker />
    </Dialog>
  );
}
