import type { PresentationSlotData, PresentationsRequest } from '../../types/sessions';

// the group in a slot: its id, number and students move, the slot's times stay
type SlotGroup = Pick<PresentationSlotData, 'groupId' | 'groupNumber' | 'students'>;

const groupOf = ({ groupId, groupNumber, students }: PresentationSlotData): SlotGroup => ({ groupId, groupNumber, students });

// the groups in their new order, back into the same times
const placed = (slots: PresentationSlotData[], groups: SlotGroup[]) => slots.map((slot, index) => ({ ...slot, ...groups[index] }));

// dragged from one slot to another: the ones in between shift by one
export function moveGroup(slots: PresentationSlotData[], from: number, to: number): PresentationSlotData[] {
  if (from === to) return slots;
  const groups = slots.map(groupOf);
  const [moved] = groups.splice(from, 1);
  groups.splice(to, 0, moved);
  return placed(slots, groups);
}

// Swap with: the two groups trade times
export function swapGroups(slots: PresentationSlotData[], first: number, second: number): PresentationSlotData[] {
  const groups = slots.map(groupOf);
  [groups[first], groups[second]] = [groups[second], groups[first]];
  return placed(slots, groups);
}

export const toPresentations = (roomId: number, slots: PresentationSlotData[]): PresentationsRequest => ({
  roomId,
  slots: slots.map(slot => ({ groupId: slot.groupId, date: slot.startsAt.slice(0, 10), start: slot.startsAt.slice(11, 16), end: slot.endsAt.slice(11, 16) })),
});
