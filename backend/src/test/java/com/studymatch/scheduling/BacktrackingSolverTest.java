package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Optional;
import java.util.Random;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.scheduling.TimetableProblem.Course;
import com.studymatch.scheduling.TimetableProblem.Room;
import com.studymatch.scheduling.TimetableTestData.Generated;

class BacktrackingSolverTest {

  @Test
  @DisplayName("On tiny problems it finds a valid timetable exactly when one exists")
  void findsOneWhenThereIsOne() {
    // Arrange
    Random random = new Random(11);
    for (int i = 0; i < 100; i++) {
      TimetableProblem problem = LnsSolverTest.tiny(random);

      // Act
      Optional<Timetable> answer = new BacktrackingSolver().solve(problem, TimetableBudget.nodes(1_000_000),
          new Random(i));

      // Assert
      assertEquals(LnsSolverTest.bruteOptimum(problem).isPresent(), answer.isPresent(), "case " + i);
      answer.ifPresent(t -> assertTrue(TimetableCost.isValid(problem, t)));
    }
  }

  @Test
  @DisplayName("A small generated semester gets a valid timetable")
  void generated() {
    // Arrange
    Generated g = TimetableTestData.generate(TimetableTestData.SMALL, 1);

    // Act
    Optional<Timetable> answer = new BacktrackingSolver().solve(g.problem(), TimetableBudget.nodes(100_000),
        new Random(1));

    // Assert
    assertTrue(TimetableCost.isValid(g.problem(), answer.orElseThrow()));
  }

  @Test
  @DisplayName("Two courses of the same teacher with one free slot have no timetable")
  void noTimetable() {
    // Arrange
    TimetableProblem p = new TimetableProblem(1, 4, List.of(new Room(30, 0), new Room(30, 0)),
        List.of(new Course(1, 10, 0, new int[] { 0 }), new Course(1, 10, 0, new int[] { 0 })),
        new int[][] { { 0b1 } });

    // Act + Assert
    assertTrue(new BacktrackingSolver().solve(p, TimetableBudget.nodes(1_000), new Random(1)).isEmpty());
  }

  @Test
  @DisplayName("It gives up with nothing when the budget runs out")
  void budgetRunsOut() {
    // Arrange: the budget is read every 256 nodes, so it needs more courses than that to notice
    Generated g = TimetableTestData.generate(TimetableTestData.UNIVERSITY, 1);

    // Act + Assert
    assertTrue(new BacktrackingSolver().solve(g.problem(), TimetableBudget.nodes(1), new Random(1)).isEmpty());
  }

}
