import { Users } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useOutletContext } from 'react-router-dom';
import { getEditionStudents } from '../../api/studentDirectory';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { PersonalitySummary } from '../../components/students/PersonalitySummary';
import { useFilterParams } from '../../hooks/useFilterParams';
import { useRemoteData } from '../../hooks/useRemoteData';
import { useStudentFormatting } from '../../hooks/useStudentFormatting';
import { Button, EmptyState, Pagination, Select, Table, TextField, type TableColumn } from '../../studymatch-ui';
import type { EditionStudentData, SubjectEditionData } from '../../types/studentDirectory';
import '../../styles/studentDirectory.css';

const PAGE_SIZE = 20;

export function TeacherStudentsPage() {
  const edition = useOutletContext<SubjectEditionData>();
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const { params, setFilter, search, setSearch, submit, clear } = useFilterParams();
  const normalized = new URLSearchParams();
  for (const key of ['search', 'classSection']) {
    const value = params.get(key)?.trim();
    if (value) normalized.set(key, value);
  }
  const query = normalized.toString();
  const load = useCallback(() => getEditionStudents(edition.id, query), [edition.id, query]);
  const students = useRemoteData(`edition:${edition.id}:${query}`, load);
  // PAGE_SIZE rows at a time instead of a class of 120 at once (#672). the page is in the address like the filters, and a
  // new filter goes back to the first one
  const pageValue = Number(params.get('page') ?? 0);
  const pageCount = Math.max(1, Math.ceil((students.data?.length ?? 0) / PAGE_SIZE));
  const page = Number.isSafeInteger(pageValue) && pageValue >= 0 ? Math.min(pageValue, pageCount - 1) : 0;
  const rows = students.data?.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) ?? [];
  // a student's page links back to this same page of the list
  const back = new URLSearchParams(normalized);
  if (page > 0) back.set('page', String(page));

  const columns: TableColumn<EditionStudentData>[] = [
    { key: 'number', header: t('directory.number') },
    {
      key: 'name', header: t('directory.name'),
      render: row => <Link to={`/subject-editions/${edition.id}/students/${row.number}?${back}`}>{row.name}</Link>,
    },
    { key: 'classSection', header: t('directory.class') },
    { key: 'personalityProfile', header: t('directory.personality'), render: row => <PersonalitySummary profile={row.personalityProfile} /> },
    { key: 'categoryLevel', header: t('directory.categoryLevel'), render: row => row.categoryLevel === null ? format.grade(null) : <span className="directory-value">{format.grade(row.categoryLevel)}</span> },
    { key: 'attendance', header: t('directory.subjectAttendance'), render: row => format.subjectAttendance(row.attendance, row.specialStatute) },
  ];

  return (
    <>
      {/* the selected tab above says it already, screen readers still get the heading */}
      <h2 className="sm-visually-hidden">{t('directory.viewStudents')}</h2>
      <form
        className="directory-filters directory-teacher-filters"
        onSubmit={submit}
        aria-label={t('directory.filters')}
      >
        <TextField name="search" type="search" label={t('directory.search')} value={search} onChange={event => setSearch(event.target.value)} />
        <Select
          name="classSection"
          label={t('directory.class')}
          value={params.get('classSection') ?? ''}
          onChange={event => setFilter('classSection', event.target.value)}
          options={[
            { value: '', label: t('directory.allClasses') },
            ...edition.classSections.map(code => ({ value: code, label: code })),
          ]}
        />
        <div className="directory-filter-actions">
          <Button variant="secondary" onClick={clear} disabled={!query && !search}>{t('directory.clear')}</Button>
        </div>
      </form>
      {students.loading || students.error !== undefined ? (
        <DataLoadState error={students.error} retry={students.retry} />
      ) : students.data && (
        <>
          <Table
            className="directory-table directory-table--teacher"
            label={t('directory.viewStudents')}
            columns={columns}
            rows={rows}
            rowKey={row => row.number}
            empty={
              <EmptyState
                icon={Users}
                title={t(query ? 'directory.noMatches' : 'directory.noEnrolled')}
                body={t(query ? 'directory.clearHint' : 'directory.noEnrolledBody')}
                action={query && <Button variant="secondary" onClick={clear}>{t('directory.clear')}</Button>}
              />
            }
          />
          {students.data.length > PAGE_SIZE && (
            <Pagination page={page + 1} pageCount={pageCount} info={t('directory.total', { count: students.data.length })}
              onPageChange={next => setFilter('page', String(next - 1))} />
          )}
          <p className="sm-caption">{t('directory.attendanceNote')}</p>
        </>
      )}
    </>
  );
}
