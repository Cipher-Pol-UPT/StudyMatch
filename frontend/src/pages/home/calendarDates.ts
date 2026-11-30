const pad = (n: number) => String(n).padStart(2, '0');

export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const weekStart = (date: Date, offset: number) => addDays(date, offset * 7 - (date.getDay() + 6) % 7);
