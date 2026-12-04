// "Go to" shortcuts (#537): G, then the letter of a page, keyed by the section key.
// A letter only has to be unique inside one role, so "new" is N for staff and admins alike.
export const GO_TO: Record<string, string> = {
  home: 'h',
  students: 's',
  registerStudent: 'n',
  createAccount: 'n',
  accounts: 'u',
  enrolments: 'e',
  attendance: 'a',
  assignments: 'a',
  subjects: 'u',
  degrees: 'd',
  categories: 'c',
  chats: 'c',
  rooms: 'r',
  schedule: 'o',
  timetables: 't',
  tutorApplications: 't',
  map: 'm',
  academicYear: 'y',
  analytics: 'i',
  helpdesk: 'k',
  help: 'q',
  calendar: 'l',
  grades: 'g',
  availability: 'v',
  groups: 'p',
  missions: 'i',
  store: 's',
};

// how long after G the second letter still counts
export const GO_TO_WINDOW = 1500;

// keys typed into a field, or while a dialog is open, are the field's or the dialog's
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export const dialogOpen = () => document.querySelector('[aria-modal="true"]') !== null;

export const isMac = () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
