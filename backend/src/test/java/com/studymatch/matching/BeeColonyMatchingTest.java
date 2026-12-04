package com.studymatch.matching;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.function.LongSupplier;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BeeColonyMatchingTest {

  private static final long BUDGET = 20_000;

  private final BeeColonyMatching colony = new BeeColonyMatching();

  @ParameterizedTest(name = "{0} students, seed {1}")
  @CsvSource({ "20, 1", "40, 2", "81, 3" })
  @DisplayName("Every student is placed once, within the sizes and away from who they're separated from")
  void resultIsValid(int students, long seed) {
    // Arrange - 10% separated
    MatchingProblem problem = MatchingTestData.randomProblem(students, 0.1, seed, 3, 4, 5);

    // Act
    Grouping grouping = colony.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(seed));

    // Assert
    assertTrue(MatchingCost.isValid(problem, grouping));
  }

  @Test
  @DisplayName("The same seed gives the same groups")
  void sameSeedSameGroups() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(30, 0.05, 7, 3, 4, 5);

    // Act
    Grouping first = colony.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(42));
    Grouping second = colony.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(42));

    // Assert
    for (int student = 0; student < problem.size(); student++) {
      assertEquals(first.groupOf(student), second.groupOf(student));
    }
  }

  @Test
  @DisplayName("Without a temperature (the pure bee colony) the groups are valid too")
  void pureColonyIsValid() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(40, 0.1, 4, 3, 4, 5);
    BeeColonyMatching pure = new BeeColonyMatching(BeeColonyMatching.DEFAULTS.withTemperature(0));

    // Act
    Grouping grouping = pure.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(4));

    // Assert
    assertTrue(MatchingCost.isValid(problem, grouping));
  }

  @Test
  @DisplayName("When the best split isn't all the optimal size, the colony changes the group sizes")
  void movesChangeTheSizes() {
    // Arrange - 12 students in groups of 3 to 5, 15% separated; the best split found is 3, 4 and 5
    MatchingProblem problem = MatchingTestData.randomProblem(12, 0.15, 204, 3, 4, 5);

    // Act
    Grouping grouping = colony.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(204));

    // Assert
    boolean allOptimal = true;
    for (int group = 0; group < grouping.groupCount(); group++) {
      allOptimal &= grouping.size(group) == problem.getOptimalSize();
    }
    assertFalse(allOptimal);
  }

  @Test
  @DisplayName("With the clock already up the colony still hands back a valid grouping")
  void noTimeStillValid() {
    // Arrange
    MatchingProblem problem = MatchingTestData.randomProblem(40, 0.1, 5, 3, 4, 5);

    // Act
    Grouping grouping = colony.solve(problem, MatchingBudget.evaluations(BUDGET, Duration.ZERO), new Random(5));

    // Assert
    assertTrue(MatchingCost.isValid(problem, grouping));
  }

  @Test
  @DisplayName("A pool that is one group finishes")
  void singleGroupFinishes() {
    // Arrange - 4 students, groups of exactly 4
    MatchingProblem problem = MatchingTestData.randomProblem(4, 0, 1, 4, 4, 4);

    // Act
    Grouping grouping = colony.solve(problem, MatchingBudget.evaluations(BUDGET), new Random(1));

    // Assert
    assertEquals(1, grouping.groupCount());
  }

  @Test
  @DisplayName("A deadline that runs out during an extra start or a scout's restart stops it there, with valid groups")
  void deadlineDuringARestart() {
    // Arrange - scouts after every try that doesn't improve, and a deadline 1 to 600 clock reads in, so it lands
    // everywhere in the run, inside greedy too
    MatchingProblem problem = MatchingTestData.randomProblem(12, 0.1, 11, 3, 4, 5);
    BeeColonyMatching restless = new BeeColonyMatching(new BeeColonyMatching.Settings(10, 0, 0.9, 0.005, 0.2));
    Set<String> cutOff = new HashSet<>();

    for (long deadline = 1; deadline <= 600; deadline++) {
      DeadlineClock clock = new DeadlineClock(deadline);

      // Act
      Grouping grouping = restless.solve(problem,
          MatchingBudget.evaluations(BUDGET, Duration.ofNanos(deadline), clock), new Random(11));

      // Assert - inside greedy it stops at the next student, and the colony returns straight after
      assertTrue(MatchingCost.isValid(problem, grouping));
      if (clock.inGreedy != null) {
        cutOff.add(clock.inGreedy);
        assertTrue(clock.readsAfter() <= 3, "deadline " + deadline + ": " + clock.readsAfter() + " reads after it");
      }
    }
    assertTrue(cutOff.containsAll(Set.of("solve", "scout")), "cut off in " + cutOff);
  }

  // moves 1 ns per read; when the deadline passes it notes the colony method that was running greedy, if any:
  // solve for an extra start, scout for a restart
  private static final class DeadlineClock implements LongSupplier {

    private final long deadline;
    private long now;
    private String inGreedy;

    DeadlineClock(long deadline) {
      this.deadline = deadline;
    }

    @Override
    public long getAsLong() {
      if (now == deadline) {
        inGreedy = StackWalker.getInstance().walk(frames -> greedyCaller(frames.toList()));
      }
      return now++;
    }

    long readsAfter() {
      return now - 1 - deadline;
    }

    private static String greedyCaller(List<StackWalker.StackFrame> frames) {
      if (frames.stream().noneMatch(frame -> frame.getClassName().equals(GreedyMatching.class.getName()))) {
        return null;
      }
      return frames.stream().filter(frame -> frame.getClassName().equals(BeeColonyMatching.class.getName()))
          .findFirst().map(StackWalker.StackFrame::getMethodName).orElse(null);
    }

  }

}
