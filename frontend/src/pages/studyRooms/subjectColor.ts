// the backend subjects have no colour, so pick one of the palette's subject colours by subject id (#557)
const SUBJECT_COLOURS = 8;

export const subjectColor = (subjectId: number) => `var(--sm-subject-${(subjectId % SUBJECT_COLOURS) + 1})`;
