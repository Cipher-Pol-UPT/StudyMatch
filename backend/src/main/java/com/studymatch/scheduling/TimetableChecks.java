package com.studymatch.scheduling;

import java.util.ArrayList;
import java.util.List;

// counts that prove a problem has no timetable before searching, so Staff gets a reason instead of a timeout.
// passing them doesn't mean there is one
public final class TimetableChecks {

  // needed and free are in slots
  public record Shortfall(int index, int needed, int free) {
  }

  private TimetableChecks() {
  }

  // courses no room fits, by type and seats
  public static List<Integer> withoutRoom(TimetableProblem problem) {
    List<Integer> courses = new ArrayList<>();
    for (int c = 0; c < problem.courseCount(); c++) {
      boolean fits = false;
      for (int r = 0; r < problem.roomCount() && !fits; r++) {
        fits = problem.roomFits(c, r);
      }
      if (!fits) {
        courses.add(c);
      }
    }
    return courses;
  }

  // people whose courses take more slots than they're free in the week
  public static List<Shortfall> busyPeople(TimetableProblem problem) {
    int[] needed = new int[problem.personCount()];
    for (int c = 0; c < problem.courseCount(); c++) {
      for (int p : problem.peopleOf(c)) {
        needed[p] += problem.course(c).length();
      }
    }
    List<Shortfall> people = new ArrayList<>();
    for (int p = 0; p < problem.personCount(); p++) {
      int free = 0;
      for (int d = 0; d < problem.days(); d++) {
        free += Integer.bitCount(problem.availability(p, d) & problem.dayMask());
      }
      if (needed[p] > free) {
        people.add(new Shortfall(p, needed[p], free));
      }
    }
    return people;
  }

  // room types whose courses take more slots than all their rooms have in the week; index is the type
  public static List<Shortfall> fullRoomTypes(TimetableProblem problem, int types) {
    int[] needed = new int[types];
    int[] free = new int[types];
    for (TimetableProblem.Course course : problem.courses()) {
      needed[course.roomType()] += course.length();
    }
    for (TimetableProblem.Room room : problem.rooms()) {
      free[room.type()] += problem.slots();
    }
    List<Shortfall> full = new ArrayList<>();
    for (int t = 0; t < types; t++) {
      if (needed[t] > free[t]) {
        full.add(new Shortfall(t, needed[t], free[t]));
      }
    }
    return full;
  }

}
