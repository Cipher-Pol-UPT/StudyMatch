package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Random;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;
import com.studymatch.scheduling.TimetableTestData.Generated;

class LnsSolverTest {

  private static final int SLOTS = 6;

  // a random tiny problem: 2 days of 6 slots, 2-3 rooms, 4 people, 3-5 courses, some availability missing
  static TimetableProblem tiny(Random random) {
    List<Room> rooms = new ArrayList<>();
    for (int r = 0; r < 2 + random.nextInt(2); r++) {
      rooms.add(new Room(20 + 10 * random.nextInt(3), random.nextInt(4) == 0 ? 1 : 0));
    }
    List<Course> courses = new ArrayList<>();
    for (int c = 0; c < 3 + random.nextInt(3); c++) {
      int teacher = random.nextInt(2);
      int[] people = random.nextBoolean() ? new int[] { teacher, 2 } : new int[] { teacher, 2, 3 };
      courses.add(new Course(1 + random.nextInt(3), 15 + random.nextInt(20), random.nextInt(5) == 0 ? 1 : 0, people));
    }
    int[][] availability = new int[4][2];
    for (int p = 0; p < 4; p++) {
      for (int d = 0; d < 2; d++) {
        availability[p][d] = p < 2 ? random.nextInt(1 << SLOTS) | random.nextInt(1 << SLOTS) : (1 << SLOTS) - 1;
      }
    }
    return new TimetableProblem(2, SLOTS, rooms, courses, availability);
  }

  // the first `placed` courses alone, so the brute force can cut a branch as soon as it clashes
  private static TimetableProblem partialProblem(TimetableProblem problem, int placed) {
    int[][] availability = new int[problem.personCount()][problem.days()];
    for (int p = 0; p < problem.personCount(); p++) {
      for (int d = 0; d < problem.days(); d++) {
        availability[p][d] = problem.availability(p, d);
      }
    }
    return new TimetableProblem(problem.days(), problem.slotsPerDay(), problem.rooms(),
        problem.courses().subList(0, placed), availability);
  }

  private static Timetable partial(TimetableProblem problem, int[] rooms, int[] starts, int placed) {
    return new Timetable(Arrays.copyOf(rooms, placed), Arrays.copyOf(starts, placed));
  }

  @Test
  @DisplayName("On tiny problems the solver finds the optimum, and nothing exactly when there is no timetable")
  void matchesBruteForce() {
    // Arrange
    Random random = new Random(7);
    for (int i = 0; i < 150; i++) {
      TimetableProblem problem = tiny(random);
      OptionalInt optimum = bruteOptimum(problem);

      // Act
      Optional<Timetable> answer = new LnsSolver().solve(problem, TimetableBudget.nodes(200_000), new Random(i));

      // Assert
      assertEquals(optimum.isPresent(), answer.isPresent(), "case " + i);
      if (answer.isPresent()) {
        assertTrue(TimetableCost.isValid(problem, answer.get()), "case " + i);
        assertEquals(optimum.getAsInt(), TimetableCost.penalty(problem, answer.get()).total(), "case " + i);
      }
    }
  }

  // the optimum by trying every room and start for every course; empty when there's no timetable
  static OptionalInt bruteOptimum(TimetableProblem problem) {
    int n = problem.courseCount();
    int[] best = { Integer.MAX_VALUE };
    search(problem, 0, new int[n], new int[n], best);
    return best[0] == Integer.MAX_VALUE ? OptionalInt.empty() : OptionalInt.of(best[0]);
  }

  private static void search(TimetableProblem problem, int c, int[] rooms, int[] starts, int[] best) {
    if (c == problem.courseCount()) {
      Timetable t = new Timetable(rooms, starts);
      best[0] = Math.min(best[0], TimetableCost.penalty(problem, t).total());
      return;
    }
    TimetableProblem upTo = partialProblem(problem, c + 1);
    for (int r = 0; r < problem.roomCount(); r++) {
      for (int g = 0; g < problem.slots(); g++) {
        rooms[c] = r;
        starts[c] = g;
        if (TimetableCost.isValid(upTo, partial(problem, rooms, starts, c + 1))) {
          search(problem, c + 1, rooms, starts, best);
        }
      }
    }
  }

  @Test
  @DisplayName("Generated semesters always get a valid timetable")
  void generatedAreValid() {
    for (long seed = 1; seed <= 3; seed++) {
      // Arrange
      Generated g = TimetableTestData.generate(TimetableTestData.DEPARTMENT, seed);

      // Act
      Optional<Timetable> answer = new LnsSolver().solve(g.problem(), TimetableBudget.nodes(30_000), new Random(seed));

      // Assert
      assertTrue(answer.isPresent());
      assertTrue(TimetableCost.isValid(g.problem(), answer.get()));
    }
  }

  @Test
  @DisplayName("More search never gives a worse timetable than the first one found")
  void searchImproves() {
    // Arrange
    Generated g = TimetableTestData.generate(TimetableTestData.DEPARTMENT, 4);

    // Act
    int shortRun = TimetableCost.penalty(g.problem(),
        new LnsSolver().solve(g.problem(), TimetableBudget.nodes(5_000), new Random(1)).orElseThrow()).total();
    int longRun = TimetableCost.penalty(g.problem(),
        new LnsSolver().solve(g.problem(), TimetableBudget.nodes(100_000), new Random(1)).orElseThrow()).total();

    // Assert
    assertTrue(longRun <= shortRun, longRun + " > " + shortRun);
  }

  @Test
  @DisplayName("When the first search finds nothing in its share, restarts find the LNS a timetable to start from")
  void restartsFindAStart() {
    // Arrange: 324 courses, and a first search that stops at its first check, node 256, before it can place them all
    Generated g = TimetableTestData.generate(new TimetableTestData.Shape(3, 3, 3, 6, 2, 30, 80, 0.3, 0.5, 0), 1);
    LnsSolver.Settings noFirstSearch = new LnsSolver.Settings(0, 50, 6, 4, 0.4, 0.3, 0.25, 0.30, 500, 50);

    // Act
    Optional<Timetable> answer = new LnsSolver(noFirstSearch).solve(g.problem(), TimetableBudget.nodes(200_000),
        new Random(1));

    // Assert
    assertTrue(TimetableCost.isValid(g.problem(), answer.orElseThrow()));
  }

  @Test
  @DisplayName("With a node budget, the same seed gives the same timetable")
  void sameSeedSameTimetable() {
    // Arrange
    Generated g = TimetableTestData.generate(TimetableTestData.DEPARTMENT, 5);

    // Act
    Timetable a = new LnsSolver().solve(g.problem(), TimetableBudget.nodes(20_000), new Random(3)).orElseThrow();
    Timetable b = new LnsSolver().solve(g.problem(), TimetableBudget.nodes(20_000), new Random(3)).orElseThrow();

    // Assert
    assertEquals(a, b);
  }

  @Test
  @DisplayName("A course shared by two student sets keeps both of them free of clashes")
  void sharedCourseBlocksBothSets() {
    // Arrange: course 0 is for sets 1 and 2; courses 1 and 2 are one set each, in the only 2 free slots
    TimetableProblem p = new TimetableProblem(1, 2, List.of(new Room(60, 0), new Room(60, 0)),
        List.of(new Course(1, 50, 0, new int[] { 0, 1, 2 }), new Course(1, 25, 0, new int[] { 3, 1 }),
            new Course(1, 25, 0, new int[] { 4, 2 })),
        new int[][] { { 0b11 }, { 0b11 }, { 0b11 }, { 0b11 }, { 0b11 } });

    // Act
    Timetable t = new LnsSolver().solve(p, TimetableBudget.nodes(10_000), new Random(1)).orElseThrow();

    // Assert: courses 1 and 2 share the slot course 0 doesn't take
    assertTrue(TimetableCost.isValid(p, t));
    assertNotEquals(t.start(0), t.start(1));
    assertNotEquals(t.start(0), t.start(2));
    assertEquals(t.start(1), t.start(2));
  }

  @Test
  @DisplayName("No courses is an empty timetable, and a course with nowhere to go gives nothing")
  void edges() {
    // Arrange
    TimetableProblem none = new TimetableProblem(1, 4, List.of(new Room(10, 0)), List.of(), new int[][] { { 15 } });
    TimetableProblem tooBig = new TimetableProblem(1, 4, List.of(new Room(10, 0)),
        List.of(new Course(1, 11, 0, new int[] { 0 })), new int[][] { { 15 } });

    // Act + Assert
    assertEquals(0, new LnsSolver().solve(none, TimetableBudget.nodes(100), new Random(1)).orElseThrow()
        .courseCount());
    assertTrue(new LnsSolver().solve(tooBig, TimetableBudget.nodes(100), new Random(1)).isEmpty());
  }

}
