package com.studymatch.matching;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;

// scratch: every algorithm on fixed pools, seeds and counts; the printed groupings must not change when only the
// speed of the cost calculation changes
class MatchingGolden {

  @Test
  void golden() {
    Map<String, Supplier<MatchingAlgorithm>> algorithms = new LinkedHashMap<>();
    algorithms.put("annealing", SimulatedAnnealingMatching::new);
    algorithms.put("bee colony", BeeColonyMatching::new);
    algorithms.put("ants", AntColonyMatching::new);
    algorithms.put("genetic", GeneticMatching::new);
    algorithms.put("ftta", FttaMatching::new);
    algorithms.put("greedy", GreedyMatching::new);
    long evaluations = Long.getLong("evaluations", 200_000);
    for (int students : new int[] { 40, 80, 120 }) {
      for (double separations : new double[] { 0.05, 0.15 }) {
        for (long seed = 201; seed <= 202; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
          for (Map.Entry<String, Supplier<MatchingAlgorithm>> algorithm : algorithms.entrySet()) {
            Grouping grouping = algorithm.getValue().get().solve(problem, MatchingBudget.evaluations(evaluations),
                new Random(seed));
            int[] groupOf = new int[problem.size()];
            for (int student = 0; student < groupOf.length; student++) {
              groupOf[student] = grouping.groupOf(student);
            }
            System.out.printf(Locale.ROOT, "GOLD %d %.2f %d %-10s %08x %.12f%n", students, separations, seed,
                algorithm.getKey(), Arrays.hashCode(groupOf), MatchingCost.cost(problem, grouping));
          }
        }
      }
    }
  }

}
