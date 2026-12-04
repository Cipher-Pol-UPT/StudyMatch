package com.studymatch.matching;

import java.util.Arrays;
import java.util.Random;

import org.junit.jupiter.api.Test;

// scratch: group sizes the bee colony and annealing end with on small pools
class MatchingSizes {

  @Test
  void sizes() {
    for (int students : new int[] { 12, 20, 30 }) {
      for (double separations : new double[] { 0.05, 0.15 }) {
        for (long seed = 201; seed <= 205; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
          Grouping bees = new BeeColonyMatching().solve(problem, MatchingBudget.evaluations(400_000), new Random(seed));
          Grouping annealing = new SimulatedAnnealingMatching().solve(problem, MatchingBudget.evaluations(400_000),
              new Random(seed));
          Grouping greedy = new GreedyMatching().solve(problem, MatchingBudget.evaluations(400_000), new Random(seed));
          System.out.printf("SIZES %d %.2f %d greedy %s bees %s %.4f annealing %s %.4f%n", students, separations, seed,
              sizes(greedy), sizes(bees), MatchingCost.cost(problem, bees), sizes(annealing),
              MatchingCost.cost(problem, annealing));
        }
      }
    }
  }

  private static String sizes(Grouping grouping) {
    int[] sizes = new int[grouping.groupCount()];
    for (int group = 0; group < sizes.length; group++) {
      sizes[group] = grouping.size(group);
    }
    Arrays.sort(sizes);
    return Arrays.toString(sizes).replace(" ", "");
  }

}
