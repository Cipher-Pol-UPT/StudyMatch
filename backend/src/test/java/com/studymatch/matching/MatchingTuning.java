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

  // the settings each round started from, so every round can be run again as it was
  private static final AntColonyMatching.Settings AFTER_ROUND_TWO = colony(10, 1, 1, 0.2, 5, 20, 0,
      localSearch(20_000, 0.5, 0));
  private static final AntColonyMatching.Settings PURE_AFTER_ROUND_THREE = colony(10, 1, 1, 0.2, 10, 20, 1,
      localSearch(20_000, 0.25, 0));

  private static AntColonyMatching.Settings colony(int ants, double pheromonePower, double heuristicPower,
      double evaporation, int globalBestEvery, int stagnationRounds, double fairnessWeight,
      LocalSearch.Settings localSearch) {
    return new AntColonyMatching.Settings(ants, pheromonePower, heuristicPower, evaporation, 0.01, globalBestEvery,
        stagnationRounds, fairnessWeight, 0, localSearch);
  }

  // swaps only, no rotations, no tabu
  private static LocalSearch.Settings localSearch(int steps, double targetedShare, double temperature) {
    return new LocalSearch.Settings(steps, 0, targetedShare, temperature, 0, 0, 20);
  }

  @Test
  void tuneAnts() {
    // the first defaults, then random picks from the grid
    Set<AntColonyMatching.Settings> candidates = new LinkedHashSet<>();
    candidates.add(colony(10, 1, 2, 0.1, 5, 20, 0, localSearch(200, 0.5, 0)));
    Random random = new Random(2026);
    int[] ants = { 5, 10, 20 };
    double[] pheromonePowers = { 1, 2 };
    double[] heuristicPowers = { 1, 2, 4 };
    double[] evaporations = { 0.05, 0.1, 0.2 };
    int[] localSearchSteps = { 200, 1_000, 5_000 };
    while (candidates.size() < ANT_SAMPLES) {
      candidates.add(colony(ants[random.nextInt(ants.length)], pheromonePowers[random.nextInt(pheromonePowers.length)],
          heuristicPowers[random.nextInt(heuristicPowers.length)], evaporations[random.nextInt(evaporations.length)],
          5, 20, 0, localSearch(localSearchSteps[random.nextInt(localSearchSteps.length)], 0.5, 0)));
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
    List<AntColonyMatching.Settings> top = List.of(colony(5, 2, 1, 0.2, 5, 20, 0, localSearch(0, 0.5, 0)),
        colony(10, 1, 2, 0.05, 5, 20, 0, localSearch(0, 0.5, 0)), colony(10, 1, 1, 0.2, 5, 20, 0, localSearch(0, 0.5, 0)));
    List<Result> results = new ArrayList<>();
    for (AntColonyMatching.Settings base : top) {
      for (int steps : new int[] { 5_000, 10_000, 20_000, 50_000 }) {
        AntColonyMatching.Settings settings = base.withLocalSearch(base.localSearch().withSteps(steps));
        results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
      }
    }
    print("ants, local search length", results);
  }

  // third round: the knobs that were picked by hand, plus fairness while building and a local search temperature
  @Test
  void tuneAntExtras() {
    Set<AntColonyMatching.Settings> candidates = new LinkedHashSet<>();
    candidates.add(AFTER_ROUND_TWO);
    Random random = new Random(2027);
    double[] targeted = { 0.25, 0.5, 0.75 };
    int[] globalBest = { 2, 5, 10 };
    int[] stagnation = { 10, 20, 50 };
    double[] fairness = { 0, 0.5, 1, 2 };
    double[] temperatures = { 0, 0.05, 0.2 };
    while (candidates.size() < 15) {
      LocalSearch.Settings search = AFTER_ROUND_TWO.localSearch()
          .withTargetedShare(targeted[random.nextInt(targeted.length)]);
      candidates.add(AFTER_ROUND_TWO
          .withSchedule(globalBest[random.nextInt(globalBest.length)], stagnation[random.nextInt(stagnation.length)])
          .withFairnessWeight(fairness[random.nextInt(fairness.length)])
          .withLocalSearch(search.withTemperature(temperatures[random.nextInt(temperatures.length)])));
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
    AntColonyMatching.Settings base = colony(10, 1, 1, 0.2, 10, 50, 2, localSearch(20_000, 0.5, 0.2));
    List<Result> results = new ArrayList<>();
    for (double temperature : new double[] { 0.2, 0.5, 1.0 }) {
      for (double fairness : new double[] { 2, 4 }) {
        for (int steps : new int[] { 20_000, 40_000 }) {
          AntColonyMatching.Settings settings = base.withFairnessWeight(fairness)
              .withLocalSearch(base.localSearch().withTemperature(temperature).withSteps(steps));
          results.add(new Result(settings.toString(), averageCost(() -> new AntColonyMatching(settings))));
        }
      }
    }
    print("ants, hybrid", results);
  }

  // fifth round: tabu search, three way rotations and Ant Colony System fading, alone and together
  @Test
  void tuneAntNewMoves() {
    AntColonyMatching.Settings pure = PURE_AFTER_ROUND_THREE;
    LocalSearch.Settings search = pure.localSearch();
    Map<String, AntColonyMatching.Settings> candidates = new LinkedHashMap<>();
    candidates.put("pure ACO (after round 3)", pure);
    candidates.put("hybrid (round 4)", AntColonyMatching.DEFAULTS);
    for (int tenure : new int[] { 5, 10, 20 }) {
      candidates.put("tabu " + tenure, pure.withLocalSearch(search.withTabu(tenure, 20)));
    }
    for (double rotations : new double[] { 0.25, 0.5 }) {
      candidates.put("rotations " + rotations, pure.withLocalSearch(search.withRotationShare(rotations)));
    }
    for (double fade : new double[] { 0.05, 0.1 }) {
      candidates.put("local fading " + fade, pure.withLocalEvaporation(fade));
    }
    candidates.put("tabu 10 + rotations 0.25",
        pure.withLocalSearch(search.withTabu(10, 20).withRotationShare(0.25)));
    candidates.put("tabu 10 + fading 0.1", pure.withLocalSearch(search.withTabu(10, 20)).withLocalEvaporation(0.1));
    candidates.put("tabu 10 + rotations 0.25 + fading 0.1",
        pure.withLocalSearch(search.withTabu(10, 20).withRotationShare(0.25)).withLocalEvaporation(0.1));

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
