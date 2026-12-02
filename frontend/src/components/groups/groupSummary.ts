import type { TFunction } from 'i18next';
import type { GroupPersonalityData, GroupRangeData, GroupSummaryData } from '../../types/groups';

const FLAGS: (keyof GroupPersonalityData)[] = ['lowAgreeableness', 'lowEmotionalStability', 'lowConscientiousness', 'highConscientiousness', 'extraverts'];

// a range in whole numbers, once when both ends round the same
function range(key: 'level' | 'attendance', value: GroupRangeData | null, t: TFunction) {
  if (!value) return undefined;
  const lowest = Math.round(value.lowest);
  const highest = Math.round(value.highest);
  return lowest === highest ? t(`groups.summary.${key}One`, { value: lowest }) : t(`groups.summary.${key}`, { lowest, highest });
}

// the group's summary in one line (#540), "Grades 11–16 · attendance 78–95% · 1 extravert": an empty range and a flag
// nobody has are left out, and a summary with nothing in it has no line. It starts with a capital whichever part is first
export function groupSummary(summary: GroupSummaryData, t: TFunction): string | undefined {
  const parts = [
    range('level', summary.level, t),
    range('attendance', summary.attendance, t),
    ...FLAGS.filter(flag => (summary.personality?.[flag] ?? 0) > 0)
      .map(flag => t(`groups.summary.${flag}`, { count: summary.personality?.[flag] })),
  ].filter(part => part !== undefined);
  const line = parts.join(' · ');
  return line ? line.charAt(0).toLocaleUpperCase() + line.slice(1) : undefined;
}
