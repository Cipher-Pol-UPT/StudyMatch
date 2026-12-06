import { createContext, useContext } from 'react';

// a student's page under a subject tells the subject's breadcrumb who it is, so the trail ends on their name and not
// on the number in the address (#672). outside the layout (a page on its own in a test) nobody listens
export const StudentNameContext = createContext<(name: string | undefined) => void>(() => undefined);
export const useReportStudentName = () => useContext(StudentNameContext);
