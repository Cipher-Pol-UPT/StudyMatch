import { BookOpen, User } from 'lucide-react';
import { getMySubjects } from '../../api/enrolments';
import { getEditionStudents, getMySubjectEditions, getStudents } from '../../api/studentDirectory';
import { getSubjects } from '../../api/subjects';
import type { IconComponent } from '../../studymatch-ui';
import type { Role } from '../../types/enums';

export type QuickGroup = 'pages' | 'subjects' | 'students';

export interface QuickItem {
  id: string;
  group: QuickGroup;
  label: string;
  hint?: string;
  icon: IconComponent;
  path: string;
  // the letter after G, for pages
  shortcut?: string;
}

// load: a short list fetched once when the menu opens, filtered here
// find: a search the server does, for lists too long to fetch whole
export interface QuickSources {
  load?: () => Promise<QuickItem[]>;
  find?: (query: string) => Promise<QuickItem[]>;
}

// results per group once something is typed
export const QUICK_LIMIT = 5;

const latestYear = <T extends { academicYear: number }>(list: T[]) => {
  const year = Math.max(...list.map(item => item.academicYear));
  return list.filter(item => item.academicYear === year);
};

const subject = (id: string, code: string, name: string, path: string, hint?: string): QuickItem =>
  ({ id: `subject-${id}`, group: 'subjects', label: `${code} · ${name}`, hint, icon: BookOpen, path });

const student = (id: string, number: number, name: string, path: string, hint: string): QuickItem =>
  ({ id: `student-${id}`, group: 'students', label: name, hint: `${number} · ${hint}`, icon: User, path });

// staff have no page per subject, so a subject opens its edit dialog on Subjects
const staff: QuickSources = {
  load: () => getSubjects().then(list => list.map(item => subject(String(item.id), item.code, item.name, `/subjects?edit=${item.id}`))),
  find: query => getStudents(new URLSearchParams({ search: query }).toString()).then(page => page.content
    .slice(0, QUICK_LIMIT)
    .map(item => student(String(item.number), item.number, item.name, `/students/${item.number}`, item.degree))),
};

// a teacher's subjects this year and the students in each, one request per subject
const teacher: QuickSources = {
  load: async () => {
    const editions = latestYear(await getMySubjectEditions());
    const students = await Promise.all(editions.map(edition => getEditionStudents(edition.id).then(list => list
      .map(item => student(`${edition.id}-${item.number}`, item.number, item.name,
        `/subject-editions/${edition.id}/students/${item.number}`, edition.subject.name)))));
    return [
      ...editions.map(edition => subject(String(edition.id), edition.subject.code, edition.subject.name, `/subject-editions/${edition.id}/students`)),
      ...students.flat(),
    ];
  },
};

const studentSources: QuickSources = {
  load: () => getMySubjects().then(list => latestYear(list)
    .map(item => subject(String(item.subjectEditionId), item.subjectCode, item.subjectName, `/subjects/${item.subjectEditionId}`))),
};

export function sourcesFor(role: Role): QuickSources {
  if (role === 'STAFF') return staff;
  if (role === 'TEACHER') return teacher;
  if (role === 'STUDENT') return studentSources;
  return {};
}

// "joao" finds "João", and every word typed has to start a word of the name or the hint,
// so "ana" finds Ana and Analytics but not Management
const words = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export function matches(item: QuickItem, query: string): boolean {
  const text = words(`${item.label} ${item.hint ?? ''}`);
  return words(query).every(word => text.some(part => part.startsWith(word)));
}
