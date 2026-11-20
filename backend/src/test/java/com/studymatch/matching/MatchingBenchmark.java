package com.studymatch.matching;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

import org.junit.jupiter.api.Test;

// not a test: compares the algorithms on the same generated classes. Run it with ./mvnw test -Dtest=MatchingBenchmark
class MatchingBenchmark {

  // about 5 minutes: at 20 students everything ties, so only the sizes where the algorithms differ
  private static final int[] POOL_SIZES = { 40, 80 };
  private static final double[] SEPARATION_SHARES = { 0.05 };
  private static final int SEEDS = 5;
  private static final int[] SECONDS = { 1, 5, 10 };
  private static final int CORES = Runtime.getRuntime().availableProcessors();

  private record Run(String algorithm, int students, double separations, long seed, int seconds, double cost,
      boolean valid, long evaluations, long millis) {
  }

  @Test
  void compareAlgorithms() throws IOException {
    Map<String, MatchingAlgorithm> algorithms = new LinkedHashMap<>();
    algorithms.put("annealing", new SimulatedAnnealingMatching());
    algorithms.put("ants", new AntColonyMatching());
    compare(algorithms, false, Path.of("target", "matching-benchmark.csv"));
  }

  // on the clock, so it needs a quiet machine; run it with -Dtest=MatchingBenchmark#compareParallel
  @Test
  void compareParallel() throws IOException {
    Map<String, MatchingAlgorithm> algorithms = new LinkedHashMap<>();
    algorithms.put("annealing x" + CORES, new ParallelRestarts(SimulatedAnnealingMatching::new, CORES));
    // one ant per core, so both use every core
    AntColonyMatching.Settings tuned = AntColonyMatching.DEFAULTS;
    AntColonyMatching.Settings onePerCore = tuned.withAnts(CORES);
    algorithms.put("parallel ants", new AntColonyMatching(onePerCore, true));
    compare(algorithms, true, Path.of("target", "matching-benchmark-parallel.csv"));
  }

  // is the pheromone doing anything? the same ants with pheromone weight 0 build guided by the cost only
  @Test
  void comparePheromone() throws IOException {
    AntColonyMatching.Settings tuned = AntColonyMatching.DEFAULTS;
    AntColonyMatching.Settings blind = tuned.withPheromonePower(0);
    Map<String, MatchingAlgorithm> algorithms = new LinkedHashMap<>();
    algorithms.put("ants", new AntColonyMatching());
    algorithms.put("no pheromone", new AntColonyMatching(blind));
    compare(algorithms, false, Path.of("target", "matching-benchmark-pheromone.csv"));
  }

  // annealing sometimes gets stuck on a class, so every class runs a few times: the average and the worst run count
  @Test
  void compareRobustness() throws IOException {
    robustness(0.05, Path.of("target", "matching-benchmark-robustness.csv"));
  }

  // the same with tight constraints: 15% of the pairs separated, like a teacher who keeps many students apart
  @Test
  void compareHard() throws IOException {
    robustness(0.15, Path.of("target", "matching-benchmark-hard.csv"));
  }

  private static void robustness(double separations, Path output) throws IOException {
    AntColonyMatching.Settings tuned = AntColonyMatching.DEFAULTS;
    // the best of the fourth tuning round, with a local search that keeps some worse swaps like annealing
    AntColonyMatching.Settings hybrid = tuned.withExtras(0.5, 10, 50, 4, 0.2).withLocalSearchSteps(40_000);
    Map<String, MatchingAlgorithm> algorithms = new LinkedHashMap<>();
    algorithms.put("annealing", new SimulatedAnnealingMatching());
    algorithms.put("ants", new AntColonyMatching());
    algorithms.put("ants, hybrid", new AntColonyMatching(hybrid));
    // tabu as the ants' local search, with the sample size that made tabu work on its own
    AntColonyMatching.Settings withTabu = tuned.withNewMoves(5, 0, 0).withTabuSample(1_000)
        .withLocalSearchSteps(100_000);
    algorithms.put("ants + tabu", new AntColonyMatching(withTabu));
    algorithms.put("tabu search", new TabuSearchMatching());
    int students = 80;
    int seconds = 10;
    int repeats = 3;

    List<String> lines = new ArrayList<>(List.of("algorithm,class,run,cost"));
    Map<String, List<Double>> costs = new LinkedHashMap<>();
    for (long seed = 1; seed <= SEEDS; seed++) {
      MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
      for (int repeat = 1; repeat <= repeats; repeat++) {
        for (Map.Entry<String, MatchingAlgorithm> algorithm : algorithms.entrySet()) {
          MatchingBudget budget = MatchingBudget.cpuTime(Duration.ofSeconds(seconds));
          Grouping grouping = algorithm.getValue().solve(problem, budget, new Random(seed * 100 + repeat));
          double cost = MatchingCost.cost(problem, grouping);
          costs.computeIfAbsent(algorithm.getKey(), name -> new ArrayList<>()).add(cost);
          lines.add(String.format(Locale.ROOT, "%s,%d,%d,%.4f", algorithm.getKey(), seed, repeat, cost));
        }
      }
    }
    Files.write(output, lines);

    System.out.printf(Locale.ROOT, "%n%d students, %.0f%% separated, %d s, %d runs per class%n", students,
        separations * 100, seconds, repeats);
    for (Map.Entry<String, List<Double>> entry : costs.entrySet()) {
      List<Double> values = entry.getValue();
      StringBuilder perClass = new StringBuilder();
      for (int index = 0; index < values.size(); index += repeats) {
        perClass.append(String.format(Locale.ROOT, " %.3f",
            values.subList(index, index + repeats).stream().mapToDouble(Double::doubleValue).average().orElseThrow()));
      }
      System.out.printf(Locale.ROOT, "  %-17s average %.3f  worst %.3f  best %.3f  per class:%s%n", entry.getKey(),
          values.stream().mapToDouble(Double::doubleValue).average().orElseThrow(),
          values.stream().mapToDouble(Double::doubleValue).max().orElseThrow(),
          values.stream().mapToDouble(Double::doubleValue).min().orElseThrow(), perClass);
    }
  }

  private static void compare(Map<String, MatchingAlgorithm> algorithms, boolean wallClock, Path output)
      throws IOException {
    List<Run> runs = new ArrayList<>();
    for (int students : POOL_SIZES) {
      for (double separations : SEPARATION_SHARES) {
        for (long seed = 1; seed <= SEEDS; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
          // greedy doesn't use the budget, once is enough
          runs.add(run("greedy", new GreedyMatching(), problem, separations, seed, 0, wallClock));
          for (int seconds : SECONDS) {
            for (Map.Entry<String, MatchingAlgorithm> algorithm : algorithms.entrySet()) {
              runs.add(run(algorithm.getKey(), algorithm.getValue(), problem, separations, seed, seconds, wallClock));
            }
          }
        }
      }
    }
    write(runs, output);
    printSummary(runs, algorithms.keySet());
  }

  private static Run run(String name, MatchingAlgorithm algorithm, MatchingProblem problem, double separations,
      long seed, int seconds, boolean wallClock) {
    // processor time, so whatever else runs on the machine doesn't change the results;
    // parallel runs need the clock, since processor time only counts one thread
    Duration limit = Duration.ofSeconds(seconds);
    MatchingBudget budget = wallClock ? MatchingBudget.time(limit) : MatchingBudget.cpuTime(limit);
    long start = System.nanoTime();
    Grouping grouping = algorithm.solve(problem, budget, new Random(seed));
    long millis = (System.nanoTime() - start) / 1_000_000;
    return new Run(name, problem.size(), separations, seed, seconds, MatchingCost.cost(problem, grouping),
        MatchingCost.isValid(problem, grouping), budget.getUsed(), millis);
  }

  private static void write(List<Run> runs, Path output) throws IOException {
    List<String> lines = new ArrayList<>();
    lines.add("algorithm,students,separations,seed,seconds,cost,valid,evaluations,millis");
    for (Run run : runs) {
      lines.add(String.format(Locale.ROOT, "%s,%d,%.2f,%d,%d,%.4f,%b,%d,%d", run.algorithm(), run.students(),
          run.separations(), run.seed(), run.seconds(), run.cost(), run.valid(), run.evaluations(), run.millis()));
    }
    Files.write(output, lines);
  }

  // per class type and budget: average cost (greedy as the floor) and how often each one had the lowest cost
  private static void printSummary(List<Run> runs, Iterable<String> names) {
    for (int students : POOL_SIZES) {
      for (double separations : SEPARATION_SHARES) {
        double greedy = average(runs, "greedy", students, separations, 0);
        System.out.printf(Locale.ROOT, "%n%d students, %.0f%% separated (greedy %.3f)%n", students,
            separations * 100, greedy);
        for (int seconds : SECONDS) {
          StringBuilder line = new StringBuilder(String.format(Locale.ROOT, "  %2d s:", seconds));
          for (String name : names) {
            line.append(String.format(Locale.ROOT, "  %s %.3f (best %d/%d)", name,
                average(runs, name, students, separations, seconds),
                wins(runs, name, students, separations, seconds), SEEDS));
          }
          System.out.println(line);
        }
      }
    }
  }

  private static List<Run> matching(List<Run> runs, String name, int students, double separations, int seconds) {
    return runs.stream().filter(run -> run.algorithm().equals(name) && run.students() == students
        && run.separations() == separations && run.seconds() == seconds).toList();
  }

  private static double average(List<Run> runs, String name, int students, double separations, int seconds) {
    return matching(runs, name, students, separations, seconds).stream().mapToDouble(Run::cost).average()
        .orElse(Double.NaN);
  }

  private static long wins(List<Run> runs, String name, int students, double separations, int seconds) {
    long wins = 0;
    for (long seed = 1; seed <= SEEDS; seed++) {
      long current = seed;
      List<Run> sameClass = runs.stream().filter(run -> run.students() == students
          && run.separations() == separations && run.seed() == current && run.seconds() == seconds).toList();
      double lowest = sameClass.stream().mapToDouble(Run::cost).min().orElse(Double.NaN);
      wins += sameClass.stream().anyMatch(run -> run.algorithm().equals(name) && run.cost() == lowest) ? 1 : 0;
    }
    return wins;
  }

}
