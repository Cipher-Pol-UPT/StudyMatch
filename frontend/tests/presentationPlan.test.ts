import { describe, expect, it } from 'vitest';
import { moveGroup, swapGroups, toPresentations } from '../src/pages/teacher/presentationPlan';
import type { PresentationSlotData } from '../src/types/sessions';

const slot = (number: number, start: string, end: string): PresentationSlotData => ({
  groupId: 100 + number, groupNumber: number, startsAt: `2027-01-15T${start}:00`, endsAt: `2027-01-15T${end}:00`,
  students: [{ number: 50000 + number, name: `Test ${number}`, classSection: 'T1' }],
});
const slots = [slot(1, '09:00', '09:20'), slot(2, '09:20', '09:40'), slot(3, '09:40', '10:00'), slot(4, '10:00', '10:20')];
const order = (result: PresentationSlotData[]) => result.map(item => [item.startsAt.slice(11, 16), item.groupNumber]);

describe('presentation plan', () => {
  it('moving a group down shifts the ones in between up, the times stay', () => {
    expect(order(moveGroup(slots, 0, 2))).toEqual([['09:00', 2], ['09:20', 3], ['09:40', 1], ['10:00', 4]]);
  });

  it('moving a group up shifts the ones in between down', () => {
    expect(order(moveGroup(slots, 3, 1))).toEqual([['09:00', 1], ['09:20', 4], ['09:40', 2], ['10:00', 3]]);
  });

  it('dropping a group where it is changes nothing', () => {
    expect(moveGroup(slots, 1, 1)).toBe(slots);
  });

  it('the students go with their group', () => {
    const moved = moveGroup(slots, 0, 3);
    expect(moved[3].groupId).toBe(101);
    expect(moved[3].students[0].number).toBe(50001);
  });

  it('swapping trades only the two groups', () => {
    expect(order(swapGroups(slots, 0, 3))).toEqual([['09:00', 4], ['09:20', 2], ['09:40', 3], ['10:00', 1]]);
  });

  it('saves each group with its slot date and times', () => {
    expect(toPresentations(1, [slots[0]])).toEqual({ roomId: 1, slots: [{ groupId: 101, date: '2027-01-15', start: '09:00', end: '09:20' }] });
  });
});
