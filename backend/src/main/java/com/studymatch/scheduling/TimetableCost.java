package com.studymatch.scheduling;

import java.util.ArrayList;
import java.util.List;

// the hard rules and the penalty, the single source of truth the solver and the tests check against
public final class TimetableCost {

  public enum Rule {
    MISSING_COURSE,
    UNKNOWN_ROOM,
    ROOM_DOESNT_FIT,
    OUTSIDE_DAY,
    UNAVAILABLE,
    ROOM_CLASH,
    PERSON_CLASH
  }

  // other is the second course of a clash, -1 otherwise
  public record Violation(Rule rule, int course, int other) {
  }

  // days: person-days with a class; gaps: empty slots between a person's first and last class of a day
  public record Penalty(int days, int gaps) {

    public int total() {
      return days + gaps;
    }

  }

  private TimetableCost() {
  }

  public static List<Violation> violations(TimetableProblem problem, Timetable timetable) {
    List<Violation> found = new ArrayList<>();
    int n = problem.courseCount();
    if (timetable.courseCount() != n) {
      found.add(new Violation(Rule.MISSING_COURSE, -1, -1));
      return found;
    }
    int k = problem.slotsPerDay();
    // the block of every course that is placed properly, 0 for the rest
    int[] blocks = new int[n];
    for (int c = 0; c < n; c++) {
      int room = timetable.room(c);
      int start = timetable.start(c);
      if (start < 0 || start >= problem.slots()) {
        found.add(new Violation(Rule.OUTSIDE_DAY, c, -1));
        continue;
      }
      if (room < 0 || room >= problem.roomCount()) {
        found.add(new Violation(Rule.UNKNOWN_ROOM, c, -1));
        continue;
      }
      int block = problem.block(c, start % k);
      if (block == 0) {
        found.add(new Violation(Rule.OUTSIDE_DAY, c, -1));
        continue;
      }
      if (!problem.roomFits(c, room)) {
        found.add(new Violation(Rule.ROOM_DOESNT_FIT, c, -1));
      }
      int day = start / k;
      for (int p : problem.peopleOf(c)) {
        if ((problem.availability(p, day) & block) != block) {
          found.add(new Violation(Rule.UNAVAILABLE, c, -1));
          break;
        }
      }
      blocks[c] = block;
    }
    for (int a = 0; a < n; a++) {
      for (int b = a + 1; b < n; b++) {
        if (blocks[a] == 0 || blocks[b] == 0 || timetable.start(a) / k != timetable.start(b) / k
            || (blocks[a] & blocks[b]) == 0) {
          continue;
        }
        if (timetable.room(a) == timetable.room(b)) {
          found.add(new Violation(Rule.ROOM_CLASH, a, b));
        }
        if (share(problem.peopleOf(a), problem.peopleOf(b))) {
          found.add(new Violation(Rule.PERSON_CLASH, a, b));
        }
      }
    }
    return found;
  }

  public static boolean isValid(TimetableProblem problem, Timetable timetable) {
    return violations(problem, timetable).isEmpty();
  }

  // for a valid timetable; an invalid one has no meaningful penalty
  public static Penalty penalty(TimetableProblem problem, Timetable timetable) {
    int k = problem.slotsPerDay();
    int[][] busy = new int[problem.personCount()][problem.days()];
    for (int c = 0; c < problem.courseCount(); c++) {
      int day = timetable.start(c) / k;
      int block = problem.block(c, timetable.start(c) % k);
      for (int p : problem.peopleOf(c)) {
        busy[p][day] |= block;
      }
    }
    int days = 0;
    int gaps = 0;
    for (int[] person : busy) {
      for (int mask : person) {
        if (mask != 0) {
          days++;
          gaps += span(mask) - Integer.bitCount(mask);
        }
      }
    }
    return new Penalty(days, gaps);
  }

  // slots from the first class to the end of the last one
  static int span(int mask) {
    return Integer.SIZE - Integer.numberOfLeadingZeros(mask) - Integer.numberOfTrailingZeros(mask);
  }

  private static boolean share(int[] a, int[] b) {
    for (int x : a) {
      for (int y : b) {
        if (x == y) {
          return true;
        }
      }
    }
    return false;
  }

}
