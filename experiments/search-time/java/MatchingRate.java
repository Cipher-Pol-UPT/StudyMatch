package com.studymatch.matching;

import java.time.Duration;
import java.util.Locale;
import java.util.Random;

import org.junit.jupiter.api.Test;

// scratch: cost calculations per second of processor time
class MatchingRate {

  @Test
  void rate() {
    for (int students : new int[] { 40, 120 }) {
      MatchingProblem problem = MatchingTestData.randomProblem(students, 0.05, 201, 3, 4, 5);
      MatchingAlgorithm[] algorithms = { new BeeColonyMatching(), new SimulatedAnnealingMatching(), new AntColonyMatching() };
      for (MatchingAlgorithm algorithm : algorithms) {
        MatchingBudget budget = MatchingBudget.cpuTime(Duration.ofSeconds(3));
        algorithm.solve(problem, budget, new Random(1));
        System.out.printf(Locale.ROOT, "RATE %d %s %d%n", students, algorithm.getClass().getSimpleName(), budget.getUsed() / 3);
      }
    }
  }

}
