package com.studymatch.matching;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.Random;
import java.util.Set;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;

// not a test: tries settings for the ants and for annealing. Run it with ./mvnw test -Dtest=MatchingTuning
class MatchingTuning {

  private static final int[] POOL_SIZES = { 40, 80 };
  // other classes than the benchmark's (seeds 1-5), so the tuning doesn't fit the classes we score on
  private static final long[] SEEDS = { 101, 102, 103 };
  private static final Duration BUDGET = Duration.ofSeconds(5);
  private static final int ANT_SAMPLES = 24;

  private record Result(String settings, double cost) {
  }

  @Test
  void tuneAnts() {
    // the defaults, then random picks from the grid
    Set<AntColonyMatching.Settings> candidates = new LinkedHashSet<>();
    candidates.add(AntColonyMatching.DEFAULTS);
    Random random = new Random(2026);
    int[] ants = { 5, 10, 20 };
    double[] pheromonePowers = { 1, 2 };
    double[] heuristicPowers = { 1, 2, 4 };
    double[] evaporations = { 0.05, 0.1, 0.2 };
    int[] localSearchSteps = { 200, 1_000, 5_000 };
    while (candidates.size() < ANT_SAMPLES) {
      candidates.add(new AntColonyMatching.Settings(ants[random.nextInt(ants.length)],
          pheromonePowers[random.nextInt(pheromonePowers.length)],
          heuristicPowers[random.nextInt(heuristicPowers.length)], evaporations[random.nextInt(evaporations.length)],
          0.01, localSearchSteps[random.nextInt(localSearchSteps.length)], 0, 0.5, 5, 20, 0, 0, 0, 0, 0, 20));
    }

    List<Result> results = new ArrayList<>();
    for (AntColonyMatching.Settings settings : candidates) {
      results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
    }
    print("ants", results);
  }

  // second round: the first one's best used the longest local search tried, so try longer on its top three
  @Test
  void tuneAntLocalSearch() {
    List<AntColonyMatching.Settings> top = List.of(
        new AntColonyMatching.Settings(5, 2, 1, 0.2, 0.01, 0, 0, 0.5, 5, 20, 0, 0, 0, 0, 0, 20),
        new AntColonyMatching.Settings(10, 1, 2, 0.05, 0.01, 0, 0, 0.5, 5, 20, 0, 0, 0, 0, 0, 20),
        new AntColonyMatching.Settings(10, 1, 1, 0.2, 0.01, 0, 0, 0.5, 5, 20, 0, 0, 0, 0, 0, 20));
    List<Result> results = new ArrayList<>();
    for (AntColonyMatching.Settings base : top) {
      for (int steps : new int[] { 5_000, 10_000, 20_000, 50_000 }) {
        AntColonyMatching.Settings settings = base.withLocalSearchSteps(steps);
        results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
      }
    }
    print("ants, local search length", results);
  }

  // third round: the knobs that were picked by hand, plus fairness while building and a local search temperature
  @Test
  void tuneAntExtras() {
    Set<AntColonyMatching.Settings> candidates = new LinkedHashSet<>();
    candidates.add(AntColonyMatching.DEFAULTS);
    Random random = new Random(2027);
    double[] targeted = { 0.25, 0.5, 0.75 };
    int[] globalBest = { 2, 5, 10 };
    int[] stagnation = { 10, 20, 50 };
    double[] fairness = { 0, 0.5, 1, 2 };
    double[] temperatures = { 0, 0.05, 0.2 };
    while (candidates.size() < 15) {
      candidates.add(AntColonyMatching.DEFAULTS.withExtras(targeted[random.nextInt(targeted.length)],
          globalBest[random.nextInt(globalBest.length)], stagnation[random.nextInt(stagnation.length)],
          fairness[random.nextInt(fairness.length)], temperatures[random.nextInt(temperatures.length)]));
    }

    List<Result> results = new ArrayList<>();
    for (AntColonyMatching.Settings settings : candidates) {
      results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
    }
    print("ants, extras", results);
  }

  // fourth round: the hybrid's best temperature and fairness were the largest tried, so go further
  @Test
  void tuneAntHybrid() {
    AntColonyMatching.Settings base = AntColonyMatching.DEFAULTS.withExtras(0.5, 10, 50, 2, 0.2);
    List<Result> results = new ArrayList<>();
    for (double temperature : new double[] { 0.2, 0.5, 1.0 }) {
      for (double fairness : new double[] { 2, 4 }) {
        for (int steps : new int[] { 20_000, 40_000 }) {
          AntColonyMatching.Settings settings = base.withExtras(base.targetedShare(), base.globalBestEvery(),
              base.stagnationRounds(), fairness, temperature).withLocalSearchSteps(steps);
          results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
        }
      }
    }
    print("ants, hybrid", results);
  }

  // fifth round: tabu search, three way rotations and Ant Colony System fading, alone and together
  @Test
  void tuneAntNewMoves() {
    AntColonyMatching.Settings pure = AntColonyMatching.DEFAULTS;
    Map<String, AntColonyMatching.Settings> candidates = new LinkedHashMap<>();
    candidates.put("pure ACO (defaults)", pure);
    candidates.put("hybrid (round 4)", pure.withExtras(0.5, 10, 50, 4, 0.2).withLocalSearchSteps(40_000));
    for (int tenure : new int[] { 5, 10, 20 }) {
      candidates.put("tabu " + tenure, pure.withNewMoves(tenure, 0, 0));
    }
    for (double rotations : new double[] { 0.25, 0.5 }) {
      candidates.put("rotations " + rotations, pure.withNewMoves(0, rotations, 0));
    }
    for (double fade : new double[] { 0.05, 0.1 }) {
      candidates.put("local fading " + fade, pure.withNewMoves(0, 0, fade));
    }
    candidates.put("tabu 10 + rotations 0.25", pure.withNewMoves(10, 0.25, 0));
    candidates.put("tabu 10 + fading 0.1", pure.withNewMoves(10, 0, 0.1));
    candidates.put("tabu 10 + rotations 0.25 + fading 0.1", pure.withNewMoves(10, 0.25, 0.1));

    List<Result> results = new ArrayList<>();
    for (Map.Entry<String, AntColonyMatching.Settings> candidate : candidates.entrySet()) {
      results.add(new Result(candidate.getKey(), averageCost(() -> new AntColonyMatching(candidate.getValue()))));
    }
    print("ants, new moves", results);
  }

  // tabu search on its own; a sample of 20 swaps per step made the ants' tabu wander uphill, so bigger samples too
  @Test
  void tuneTabu() {
    List<Result> results = new ArrayList<>();
    for (int sample : new int[] { 20, 200, 1_000 }) {
      for (int tenure : new int[] { 5, 10 }) {
        TabuSearchMatching.Settings settings = new TabuSearchMatching.Settings(tenure, sample, 0.25, 200);
        results.add(new Result(settings.toString(), averageCost(() -> new TabuSearchMatching(settings))));
      }
    }
    print("tabu search", results);
  }

  @Test
  void tuneAnnealing() {
    List<Result> results = new ArrayList<>();
    for (double start : new double[] { 0.3, 1, 3 }) {
      for (double end : new double[] { 0.01, 0.001, 0.0001 }) {
        SimulatedAnnealingMatching.Settings settings = new SimulatedAnnealingMatching.Settings(start, end);
        results.add(new Result(settings.toString(), averageCost(() -> new SimulatedAnnealingMatching(settings))));
      }
    }
    print("annealing", results);
  }

  private static double averageCost(Supplier<MatchingAlgorithm> algorithm) {
    double sum = 0;
    int runs = 0;
    for (int students : POOL_SIZES) {
      for (long seed : SEEDS) {
        MatchingProblem problem = MatchingTestData.randomProblem(students, 0.05, seed, 3, 4, 5);
        Grouping grouping = algorithm.get().solve(problem, MatchingBudget.cpuTime(BUDGET), new Random(seed));
        sum += MatchingCost.cost(problem, grouping);
        runs++;
      }
    }
    return sum / runs;
  }

  private static void print(String name, List<Result> results) {
    System.out.printf(Locale.ROOT, "%n%s, best first:%n", name);
    results.stream().sorted((first, second) -> Double.compare(first.cost(), second.cost()))
        .forEach(result -> System.out.printf(Locale.ROOT, "  %.3f  %s%n", result.cost(), result.settings()));
  }

}
