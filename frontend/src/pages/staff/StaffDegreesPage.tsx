import { GraduationCap, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDegrees, registerDegree, renameDegree } from '../../api/degrees';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Button, DegreeDialog, EmptyState, Table, useToast, type TableColumn } from '../../studymatch-ui';
import type { DegreeRequest } from '../../types/degrees';
import type { DegreeData } from '../../types/studentDirectory';
import '../../styles/catalogue.css';

const byName = (a: DegreeData, b: DegreeData) => a.name.localeCompare(b.name);

// Staff → Degrees (#106): the degree programmes with their curricular years, registered and renamed here
export function StaffDegreesPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const degrees = useRemoteData('degrees', getDegrees);
  // registered or renamed here, on top of what was loaded
  const [changed, setChanged] = useState<DegreeData[]>([]);
  const [registering, setRegistering] = useState(false);
  const [renaming, setRenaming] = useState<DegreeData>();
  const rows = [...new Map([...(degrees.data ?? []), ...changed].map(row => [row.id, row])).values()].sort(byName);
  // the reloaded list already has the changes made meanwhile
  const retry = () => {
    setChanged([]);
    degrees.retry();
  };
  const columns: TableColumn<DegreeData>[] = [
    { key: 'name', header: t('fields.name') },
    { key: 'curricularYears', header: t('catalogue.curricularYears'), align: 'right', render: row => row.curricularYears },
    {
      key: 'actions', header: <span className="sm-visually-hidden">{t('ui.actions')}</span>, align: 'right',
      render: row => (
        <Button size="sm" variant="ghost" icon={Pencil} aria-label={t('catalogue.renameDegreeOf', { name: row.name })}
          onClick={() => setRenaming(row)}>
          {t('catalogue.rename')}
        </Button>
      ),
    },
  ];

  async function register(request: DegreeRequest) {
    const degree = await registerDegree(request);
    setChanged(list => [...list, degree]);
    setRegistering(false);
    toast.success(t('catalogue.degreeRegistered', { name: degree.name }));
  }

  // the years are locked, only the name goes
  async function rename({ name }: DegreeRequest) {
    if (!renaming) return;
    const degree = await renameDegree(renaming.id, { name });
    setChanged(list => [...list, degree]);
    setRenaming(undefined);
    toast.success(t('catalogue.degreeRenamed', { name: degree.name }));
  }

  return (
    <div className="role-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.degrees')}</h1>
        <p className="sm-caption">{t('catalogue.degreesIntro')}</p>
        <Button icon={Plus} className="catalogue-page__create" onClick={() => setRegistering(true)}>{t('catalogue.newDegree')}</Button>
      </header>
      {degrees.loading || degrees.error !== undefined ? (
        <DataLoadState error={degrees.error} retry={retry} />
      ) : (
        <Table
          label={t('workspace.sections.degrees')}
          columns={columns}
          rows={rows}
          rowKey={row => row.id}
          empty={<EmptyState icon={GraduationCap} title={t('catalogue.noDegrees')} body={t('catalogue.noDegreesBody')}
            action={<Button icon={Plus} onClick={() => setRegistering(true)}>{t('catalogue.newDegree')}</Button>} />}
        />
      )}
      <DegreeDialog open={registering} title="catalogue.newDegree" submitLabel="catalogue.registerDegree"
        onClose={() => setRegistering(false)} onSubmit={register} />
      <DegreeDialog open={renaming !== undefined} name={renaming?.name} curricularYears={renaming?.curricularYears}
        title="catalogue.renameDegree" submitLabel="common.save" onClose={() => setRenaming(undefined)} onSubmit={rename} />
    </div>
  );
}
