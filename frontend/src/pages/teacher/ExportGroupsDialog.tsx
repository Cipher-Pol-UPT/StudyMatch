import { FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exportGroups } from '../../api/groups';
import { appLanguage } from '../../i18n/language';
import { Banner, Button, Dialog, useFormFeedback } from '../../studymatch-ui';
import type { ExportFormat } from '../../types/enums';

interface ExportGroupsDialogProps { open: boolean; editionId: number; assignmentId: number; name: string; onClose: () => void }

// export groups (#73): the published groups as the CSV Import reads, or a PDF in the page's language. The backend
// never puts the statute in either (GR7)
export function ExportGroupsDialog({ open, editionId, assignmentId, name, onClose }: ExportGroupsDialogProps) {
  const { t, i18n } = useTranslation();
  const feedback = useFormFeedback();
  const [format, setFormat] = useState<ExportFormat>();

  const save = (chosen: ExportFormat) => {
    setFormat(chosen);
    void feedback.submit(async () => {
      const file = await exportGroups(editionId, assignmentId, chosen, appLanguage(i18n.language)?.value ?? 'en');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = chosen === 'CSV' ? 'groups.csv' : 'groups.pdf';
      link.click();
      URL.revokeObjectURL(link.href);
      onClose();
    });
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('groupExport.title')} description={name}>
      <div className="group-import">
        <p className="group-import__format">{t('groupExport.body')}</p>
        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
        <div className="groups__actions">
          <Button variant="secondary" icon={FileSpreadsheet} disabled={feedback.busy} loading={feedback.busy && format === 'CSV'}
            onClick={() => save('CSV')}>{t('groupExport.csv')}</Button>
          <Button variant="secondary" icon={FileText} disabled={feedback.busy} loading={feedback.busy && format === 'PDF'}
            onClick={() => save('PDF')}>{t('groupExport.pdf')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
