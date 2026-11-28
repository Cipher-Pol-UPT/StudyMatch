package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.studymatch.scheduling.TimetableCost.Penalty;
import com.studymatch.scheduling.TimetableCost.Rule;
import com.studymatch.scheduling.TimetableCost.Violation;
import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;

class TimetableCostTest {

  private static final int ALL = (1 << 8) - 1;

  // 2 days of 8 slots, two theory rooms for 30 and a lab for 20.
  // course 0: teacher 0 + set 2, 2 slots; course 1: teacher 1 + set 2; course 2: teacher 0 + set 3, a lab
  private static TimetableProblem problem(int[][] availability) {
    return new TimetableProblem(2, 8, List.of(new Room(30, 0), new Room(30, 0), new Room(20, 1)),
        List.of(new Course(2, 25, 0, new int[] { 0, 2 }), new Course(1, 25, 0, new int[] { 1, 2 }),
            new Course(1, 15, 1, new int[] { 0, 3 })),
        availability);
  }

  private static TimetableProblem problem() {
    return problem(new int[][] { { ALL, ALL }, { ALL, ALL }, { ALL, ALL }, { ALL, ALL } });
  }

  private static List<Rule> rules(TimetableProblem p, int[] rooms, int[] starts) {
    return TimetableCost.violations(p, new Timetable(rooms, starts)).stream().map(Violation::rule).toList();
  }

  @Test
  @DisplayName("A timetable with every course in a free, fitting place breaks nothing")
  void valid() {
    // Act + Assert: course 0 at 0-1 on day 0, course 1 at slot 2, course 2 on day 1
    assertTrue(TimetableCost.isValid(problem(), new Timetable(new int[] { 0, 0, 2 }, new int[] { 0, 2, 8 })));
  }

  @Test
  @DisplayName("Every course needs a place")
  void missingCourse() {
    // Act + Assert
    assertEquals(List.of(Rule.MISSING_COURSE), rules(problem(), new int[] { 0, 0 }, new int[] { 0, 2 }));
  }

  @Test
  @DisplayName("A course can't use a room that doesn't exist")
  void unknownRoom() {
    // Act + Assert
    assertEquals(List.of(Rule.UNKNOWN_ROOM), rules(problem(), new int[] { 3, 0, 2 }, new int[] { 0, 2, 8 }));
    assertEquals(List.of(Rule.UNKNOWN_ROOM), rules(problem(), new int[] { -1, 0, 2 }, new int[] { 0, 2, 8 }));
  }

  @Test
  @DisplayName("A lab session can't go in a theory room, and a room needs a seat for every student")
  void roomDoesntFit() {
    // Act + Assert: the lab course in theory room 1; course 0 (25 students) in the lab for 20
    assertEquals(List.of(Rule.ROOM_DOESNT_FIT), rules(problem(), new int[] { 0, 0, 1 }, new int[] { 0, 2, 8 }));
    assertEquals(List.of(Rule.ROOM_DOESNT_FIT), rules(problem(), new int[] { 2, 0, 2 }, new int[] { 0, 2, 8 }));
  }

  @ParameterizedTest(name = "course 0 from slot {0} -> outside {1}")
  @CsvSource({ "6, false", "7, true", "15, true", "16, true", "-1, true" })
  @DisplayName("A session stays inside one day: the last start of a 2-slot course is the day's second to last slot")
  void outsideDay(int start, boolean outside) {
    // Act
    List<Rule> found = rules(problem(), new int[] { 1, 0, 2 }, new int[] { start, 2, 9 });

    // Assert
    assertEquals(outside, found.contains(Rule.OUTSIDE_DAY));
  }

  @Test
  @DisplayName("Every person of a course has to be free for all of it")
  void unavailable() {
    // Arrange: teacher 0 is away in slot 1 of day 0
    TimetableProblem p = problem(new int[][] { { ALL & ~0b10, ALL }, { ALL, ALL }, { ALL, ALL }, { ALL, ALL } });

    // Act + Assert: course 0 covers slots 0-1; from slot 2 it's fine
    assertEquals(List.of(Rule.UNAVAILABLE), rules(p, new int[] { 0, 0, 2 }, new int[] { 0, 3, 8 }));
    assertTrue(rules(p, new int[] { 0, 0, 2 }, new int[] { 2, 4, 8 }).isEmpty());
  }

  @Test
  @DisplayName("Two courses can't use the same room at the same time, but right after each other is fine")
  void roomClash() {
    // Arrange: two lab courses for different people
    TimetableProblem p = new TimetableProblem(1, 8, List.of(new Room(20, 1)),
        List.of(new Course(2, 15, 1, new int[] { 0 }), new Course(1, 15, 1, new int[] { 1 })),
        new int[][] { { ALL }, { ALL } });

    // Act + Assert
    assertEquals(List.of(new Violation(Rule.ROOM_CLASH, 0, 1)),
        TimetableCost.violations(p, new Timetable(new int[] { 0, 0 }, new int[] { 0, 1 })));
    assertTrue(TimetableCost.isValid(p, new Timetable(new int[] { 0, 0 }, new int[] { 0, 2 })));
  }

  @Test
  @DisplayName("A person can't be in two courses at once, whether they teach them or attend them")
  void personClash() {
    // Act: courses 0 and 1 share student set 2; courses 0 and 2 share teacher 0
    List<Violation> set = TimetableCost.violations(problem(),
        new Timetable(new int[] { 0, 1, 2 }, new int[] { 0, 1, 8 }));
    List<Violation> teacher = TimetableCost.violations(problem(),
        new Timetable(new int[] { 0, 1, 2 }, new int[] { 0, 3, 1 }));

    // Assert
    assertEquals(List.of(new Violation(Rule.PERSON_CLASH, 0, 1)), set);
    assertEquals(List.of(new Violation(Rule.PERSON_CLASH, 0, 2)), teacher);
  }

  @Test
  @DisplayName("The same slot on different days isn't a clash")
  void otherDayNoClash() {
    // Act + Assert
    assertTrue(TimetableCost.isValid(problem(), new Timetable(new int[] { 0, 0, 2 }, new int[] { 0, 8, 9 })));
  }

  @Test
  @DisplayName("The penalty counts each person's days and the empty slots between their classes")
  void penalty() {
    // Arrange: day 0: course 0 at 0-1, course 1 at 4 (set 2 waits slots 2-3); day 1: course 2 at 8
    Timetable t = new Timetable(new int[] { 0, 0, 2 }, new int[] { 0, 4, 8 });

    // Act
    Penalty penalty = TimetableCost.penalty(problem(), t);

    // Assert: days: teacher 0 x2, teacher 1, set 2, set 3 = 5; gaps: set 2 has 2
    assertEquals(new Penalty(5, 2), penalty);
    assertEquals(7, penalty.total());
  }

  @Test
  @DisplayName("Back to back classes have no gap")
  void noGap() {
    // Act
    Penalty penalty = TimetableCost.penalty(problem(), new Timetable(new int[] { 0, 0, 2 }, new int[] { 0, 2, 8 }));

    // Assert
    assertEquals(0, penalty.gaps());
  }

  @ParameterizedTest(name = "{0} -> span {1}")
  @CsvSource({ "1, 1", "5, 3", "6, 2", "-2147483648, 1", "-1, 32" })
  @DisplayName("The span runs from the first class to the end of the last")
  void span(int mask, int span) {
    // Act + Assert
    assertEquals(span, TimetableCost.span(mask));
  }

  @Test
  @DisplayName("An invalid timetable is reported as not valid")
  void invalidIsNotValid() {
    // Act + Assert
    assertFalse(TimetableCost.isValid(problem(), new Timetable(new int[] { 0, 0, 2 }, new int[] { 0, 1, 8 })));
  }

}
