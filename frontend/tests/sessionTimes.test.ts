import { describe, expect, it } from 'vitest';
import { blockedOn, firstClash, HALF_HOURS, weekdayOf } from '../src/pages/teacher/sessionTimes';

describe('session times (#663)', () => {
  it('every half hour from 8:00 to 20:00', () => {
    expect(HALF_HOURS).toHaveLength(25);
    expect(HALF_HOURS.slice(0, 3)).toEqual(['08:00', '08:30', '09:00']);
    expect(HALF_HOURS.at(-1)).toBe('20:00');
  });

  it('a date is its weekday, a weekend or nothing is null', () => {
    expect(weekdayOf('2027-01-11')).toBe('MONDAY');
    expect(weekdayOf('2027-01-15')).toBe('FRIDAY');
    expect(weekdayOf('2027-01-16')).toBeNull();
    expect(weekdayOf('2027-01-17')).toBeNull();
    expect(weekdayOf('')).toBeNull();
  });

  it("the date's Can't teach slots, in time order", () => {
    const slots = [{ day: 'FRIDAY', start: '14:00' }, { day: 'MONDAY', start: '09:00' }, { day: 'FRIDAY', start: '10:30' }] as const;

    expect(blockedOn('2027-01-15', [...slots])).toEqual(['10:30', '14:00']);
    expect(blockedOn('2027-01-16', [...slots])).toEqual([]);
  });

  it('a slot clashes when it overlaps the session, touching ends do not', () => {
    expect(firstClash('09:00', '11:00', ['10:00'])).toBe('10:00');
    expect(firstClash('10:15', '10:45', ['10:00'])).toBe('10:00');
    expect(firstClash('09:00', '10:00', ['10:00'])).toBeUndefined();
    expect(firstClash('10:30', '11:00', ['10:00'])).toBeUndefined();
    expect(firstClash('', '11:00', ['10:00'])).toBeUndefined();
  });
});
