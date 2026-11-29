import { getDegrees } from '../../api/degrees';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { EditStudentForm } from '../../studymatch-ui';
import type { EditStudentRequest, StudentRecordData } from '../../types/studentDirectory';

export interface EditStudentProps {
  record: StudentRecordData;
  onSubmit: (changes: EditStudentRequest) => Promise<void>;
  onCancel: () => void;
}

// the degrees only load once the dialog opens, the page doesn't need them otherwise
export function EditStudent({ record, onSubmit, onCancel }: EditStudentProps) {
  const degrees = useRemoteData('degrees', getDegrees);
  if (!degrees.data) return <DataLoadState error={degrees.error} retry={degrees.retry} />;
  const student = {
    name: record.profile.name, personalEmail: record.personalEmail,
    degree: record.profile.privateProfile?.degree ?? null, curricularYear: record.profile.privateProfile?.curricularYear ?? null,
  };
  return <EditStudentForm degrees={degrees.data} student={student} onSubmit={onSubmit} onCancel={onCancel} />;
}
