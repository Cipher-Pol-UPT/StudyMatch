import { BookOpen, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getSubjects } from '../../api/subjects';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Button, EmptyState, Table, useToast, type TableColumn } from '../../studymatch-ui';
import type { SubjectData } from '../../types/subjects';
import { EditSubjectDialog } from './EditSubjectDialog';
import { SubjectDialog } from './SubjectDialog';

const byCode = (a: SubjectData, b: SubjectData) => a.code.localeCompare(b.code);

export function StaffSubjectsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const subjects = useRemoteData('subjects', getSubjects);
  const [changed, setChanged] = useState<SubjectData[]>([]);
  const [registering, setRegistering] = useState(false);
  const [editing, setEditing] = useState<SubjectData>();
  const rows = [...new Map([...(subjects.data ?? []), ...changed].map((row) => [row.id, row])).values()].sort(byCode);
  // the quick search opens a subject here, as ?edit=<id> (#537)
  const [params, setParams] = useSearchParams();
  const shown = editing ?? rows.find((row) => String(row.id) === params.get('edit'));
  const closeEdit = () => {
    setEditing(undefined);
    if (params.has('edit')) setParams({}, { replace: true });
  };
  const retry = () => {
    setChanged([]);
    subjects.retry();
  };

  const columns: TableColumn<SubjectData>[] = [
    { key: 'code', header: t('subjects.code') },
    { key: 'name', header: t('fields.name') },
    { key: 'ects', header: t('subjects.ects') },
    { key: 'category', header: t('subjects.category'), render: (row) => row.category.name },
    { key: 'degrees', header: t('subjects.degrees'), render: (row) => row.degrees.map((degree) => degree.degreeName).join(', ') },
    {
      key: 'actions', header: <span className="sm-visually-hidden">{t('ui.actions')}</span>, align: 'right',
      render: (row) => (
        <Button size="sm" variant="ghost" icon={Pencil} aria-label={t('subjects.editSubjectOf', { name: row.name })}
          onClick={() => setEditing(row)}>
          {t('subjects.edit')}
        </Button>
      ),
    },
  ];

  const registered = (subject: SubjectData) => {
    setChanged((list) => [...list, subject]);
    setRegistering(false);
    toast.success(t('subjects.subjectRegistered', { name: subject.name }));
  };

  const saved = (subject: SubjectData) => {
    setChanged((list) => [...list, subject]);
    closeEdit();
    toast.success(t('subjects.subjectSaved', { name: subject.name }));
  };

  return (
    <div className="role-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.subjects')}</h1>
        <p className="sm-caption">{t('subjects.intro')}</p>
        <Button icon={Plus} className="subjects-page__create" onClick={() => setRegistering(true)}>{t('subjects.newSubject')}</Button>
      </header>
      {subjects.loading || subjects.error !== undefined ? (
        <DataLoadState error={subjects.error} retry={retry} />
      ) : (
        <Table
          label={t('workspace.sections.subjects')}
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          empty={<EmptyState icon={BookOpen} title={t('subjects.noSubjects')} body={t('subjects.noSubjectsBody')} />}
        />
      )}
      {registering && <SubjectDialog open onClose={() => setRegistering(false)} onRegistered={registered} />}
      {shown && <EditSubjectDialog key={shown.id} subject={shown} onClose={closeEdit} onSaved={saved} />}
    </div>
  );
}
