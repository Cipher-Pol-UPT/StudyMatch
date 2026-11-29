import type { TFunction } from 'i18next';
import type { GroupingData } from '../../types/assignments';
import type { Language } from '../../types/enums';
import type { EditedGroupRequest, GroupData, SavedGroupMemberData } from '../../types/groups';

// one group while editing; key stays put while the numbers shift, sharedLanguages is null once its members changed
// (the backend works them out again on save)
export interface EditableGroup { key: string; id: number | null; members: SavedGroupMemberData[]; sharedLanguages: Language[] | null }

// withoutGroup: taken out of a group, saving waits until they're back in one
export interface GroupEdit { groups: EditableGroup[]; withoutGroup: SavedGroupMemberData[]; added: number }

export type GroupWarning =
  | { code: 'TOO_SMALL' | 'TOO_BIG'; size: number; limit: number }
  | { code: 'MIXED_CLASSES'; classes: string[] }
  | { code: 'KEEP_APART'; first: string; second: string }
  | { code: 'NO_SHARED_LANGUAGE' };

export function startEdit(groups: GroupData[]): GroupEdit {
  return {
    groups: groups.map(group => ({ key: `g${group.id}`, id: group.id, members: group.members, sharedLanguages: group.sharedLanguages })),
    withoutGroup: [],
    added: 0,
  };
}

const changed = (group: EditableGroup, members: SavedGroupMemberData[]): EditableGroup => ({ ...group, members, sharedLanguages: null });

// to another group, or to no group with target null. Blocked students never move (GR5), they can only be taken out
export function moveStudent(edit: GroupEdit, number: number, target: string | null): GroupEdit {
  const student = [...edit.withoutGroup, ...edit.groups.flatMap(group => group.members)].find(member => member.number === number);
  if (!student || student.blocked) return edit;
  const groups = edit.groups.map(group => {
    const without = group.members.filter(member => member.number !== number);
    if (group.key === target) return changed(group, [...without, student]);
    return without.length === group.members.length ? group : changed(group, without);
  });
  const withoutGroup = edit.withoutGroup.filter(member => member.number !== number);
  return { ...edit, groups, withoutGroup: target === null ? [...withoutGroup, student] : withoutGroup };
}

// a blocked student leaving their group, out of the assignment's groups for good
export function takeOut(edit: GroupEdit, number: number): GroupEdit {
  return { ...edit, groups: edit.groups.map(group => group.members.some(member => member.number === number)
    ? changed(group, group.members.filter(member => member.number !== number)) : group) };
}

export function addGroup(edit: GroupEdit): GroupEdit {
  const added = edit.added + 1;
  return { ...edit, added, groups: [...edit.groups, { key: `new${added}`, id: null, members: [], sharedLanguages: null }] };
}

// its students wait without a group, a blocked one just goes
export function removeGroup(edit: GroupEdit, key: string): GroupEdit {
  const removed = edit.groups.find(group => group.key === key);
  if (!removed) return edit;
  return {
    ...edit,
    groups: edit.groups.filter(group => group !== removed),
    withoutGroup: [...edit.withoutGroup, ...removed.members.filter(member => !member.blocked)],
  };
}

// only warnings, the backend saves them anyway; an empty group can't be saved
export function warningsOf(group: EditableGroup, rule: GroupingData): GroupWarning[] {
  const warnings: GroupWarning[] = [];
  const size = group.members.length;
  if (size === 0) return warnings;
  if (size < rule.minSize) warnings.push({ code: 'TOO_SMALL', size, limit: rule.minSize });
  if (size > rule.maxSize) warnings.push({ code: 'TOO_BIG', size, limit: rule.maxSize });
  const classes = [...new Set(group.members.map(member => member.classSection))].sort((a, b) => a.localeCompare(b));
  if (rule.sameClass && classes.length > 1) warnings.push({ code: 'MIXED_CLASSES', classes });
  const members = new Map(group.members.map(member => [member.number, member]));
  for (const { firstStudent, secondStudent } of rule.separations) {
    const first = members.get(firstStudent);
    const second = members.get(secondStudent);
    // a pair with a blocked student no longer matters, the backend drops it too
    if (first && second && !first.blocked && !second.blocked) warnings.push({ code: 'KEEP_APART', first: first.name, second: second.name });
  }
  if (group.sharedLanguages?.length === 0) warnings.push({ code: 'NO_SHARED_LANGUAGE' });
  return warnings;
}

// shared with the import preview (#73)
export function warningText(t: TFunction, warning: GroupWarning): string {
  switch (warning.code) {
    case 'TOO_SMALL': return t('editGroups.tooSmall', { limit: warning.limit });
    case 'TOO_BIG': return t('editGroups.tooBig', { limit: warning.limit });
    case 'MIXED_CLASSES': return t('editGroups.mixedClasses', { classes: warning.classes.join(', ') });
    case 'KEEP_APART': return t('editGroups.keepApart', { first: warning.first, second: warning.second });
    case 'NO_SHARED_LANGUAGE': return t('groups.noSharedLanguage');
  }
}

export const canSave = (edit: GroupEdit) =>
  edit.withoutGroup.length === 0 && edit.groups.length > 0 && edit.groups.every(group => group.members.length > 0);

export const toRequest = (edit: GroupEdit): EditedGroupRequest[] =>
  edit.groups.map(group => ({ id: group.id, members: group.members.map(member => member.number) }));
