package com.studymatch.matching;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Random;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GreedyMatchingTest {

  private static final long BUDGET = 10_000;

  private final GreedyMatching greedy = new GreedyMatching();

  @ParameterizedTest(name = "{0} students, seed {1}")
  @CsvSource({ "20, 1", "20, 2", "30, 3", "61, 4", "61, 5" })
  @DisplayName("Every student is placed once, within the sizes and away from who they're separated from")
  void resultIsValid(int students, long seed) {
    // Arrange - 5% of the pairs separated
    MatchingProblem problem = MatchingTestData.randomProblem(students, 0.05, seed, 3, 4, 5);

    // Act
    Grouping grouping = greedy.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(seed));

    // Assert
    assertEquals(problem.getGroupCount(), grouping.groupCount());
    assertTrue(MatchingCost.isValid(problem, grouping));
  }

  @Test
  @DisplayName("The same seed gives the same groups")
  void sameSeedSameGroups() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(30, 0.05, 7, 3, 4, 5);

    // Act
    Grouping first = greedy.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(42));
    Grouping second = greedy.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(42));

    // Assert
    for (int student = 0; student < problem.size(); student++) {
      assertEquals(first.groupOf(student), second.groupOf(student));
    }
  }

  @Test
  @DisplayName("Separations that leave no valid grouping are reported")
  void impossibleSeparations() {
    // Arrange - groups of 2, and student 0 is separated from everyone else
    MatchingProblem base = MatchingTestData.randomProblem(4, 0, 1, 2, 2, 2);
    List<MatchingProblem.Member> members = List.of(base.member(0), base.member(1), base.member(2), base.member(3));
    MatchingProblem problem = new MatchingProblem(members,
        List.of(new int[] { 0, 1 }, new int[] { 0, 2 }, new int[] { 0, 3 }), 2, 2, 2);

    // Act + Assert
    assertThrows(UnmetSeparationsException.class,
        () -> greedy.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(1)));
  }

  @Test
  @DisplayName("A start that can be skipped stops partway when the deadline passes")
  void deadlineStopsAPass() {
    // Arrange - a clock that moves 1 ns per read, up after 10 ns, so 10 reads in; a full pass reads once per student
    MatchingProblem problem = MatchingTestData.randomProblem(40, 0.05, 8, 3, 4, 5);
    AtomicLong clock = new AtomicLong();
    MatchingBudget budget = MatchingBudget.evaluations(BUDGET, Duration.ofNanos(10), clock::getAndIncrement);

    // Act
    Grouping grouping = greedy.solveWithin(problem, budget, new Random(8));

    // Assert - no grouping, and it stopped well before placing all 40
    assertNull(grouping);
    assertTrue(clock.get() < 20, "read the clock " + clock.get() + " times");
  }

  @Test
  @DisplayName("A start that can be skipped doesn't begin once the budget is up")
  void noBudgetNoStart() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(30, 0.05, 9, 3, 4, 5);

    // Act
    Grouping grouping = greedy.solveWithin(problem, MatchingBudget.evaluations(BUDGET, Duration.ZERO), new Random(9));

    // Assert
    assertNull(grouping);
  }

  @Test
  @DisplayName("With time left, a start that can be skipped gives the same groups as a normal one")
  void withinMatchesSolve() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(30, 0.15, 10, 3, 4, 5);

    // Act
    Grouping normal = greedy.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(10));
    Grouping within = greedy.solveWithin(problem, MatchingBudget.evaluations(BUDGET), new Random(10));

    // Assert
    for (int student = 0; student < problem.size(); student++) {
      assertEquals(normal.groupOf(student), within.groupOf(student));
    }
  }

}
