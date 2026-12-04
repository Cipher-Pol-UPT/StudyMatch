package com.studymatch.matching;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Supplier;

import org.junit.jupiter.api.Test;

// scratch: how cost falls with the budget, to see how much time each kind of pool needs
class MatchingAdaptive {

  private static final int THREADS = Integer.getInteger("threads", 4);

  private static Map<String, Supplier<MatchingAlgorithm>> algorithms() {
    Map<String, Supplier<MatchingAlgorithm>> algorithms = new LinkedHashMap<>();
    algorithms.put("annealing", SimulatedAnnealingMatching::new);
    algorithms.put("bee colony", BeeColonyMatching::new);
    algorithms.put("ants", AntColonyMatching::new);
    return algorithms;
  }

  // cost calculations per second of processor time, per algorithm and pool size
  @Test
  void rate() {
    for (int students : new int[] { 40, 80, 120 }) {
      MatchingProblem problem = MatchingTestData.randomProblem(students, 0.05, 201, 3, 4, 5);
      for (Map.Entry<String, Supplier<MatchingAlgorithm>> algorithm : algorithms().entrySet()) {
        MatchingBudget budget = MatchingBudget.cpuTime(Duration.ofSeconds(2));
        algorithm.getValue().get().solve(problem, budget, new Random(1));
        System.out.printf(Locale.ROOT, "RATE %d %-10s %,d per s%n", students, algorithm.getKey(),
            budget.getUsed() / 2);
      }
    }
  }

  // every algorithm at budgets from 1/8 to 4 times about 10 s, on 5 unseen classes per size and separation level
  @Test
  void convergence() throws Exception {
    long[] budgets = Arrays.budgets();
    ExecutorService pool = Executors.newFixedThreadPool(THREADS);
    List<Future<String>> lines = new ArrayList<>();
    List<String> only = List.of(System.getProperty("algorithms", "annealing,bee colony,ants").split(","));
    for (int students : sizes()) {
      for (double separations : new double[] { 0.05, 0.15 }) {
        for (long seed = 201; seed <= 205; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
          Map<String, Supplier<MatchingAlgorithm>> chosen = new LinkedHashMap<>();
          for (String name : only) {
            chosen.put(name, algorithms().containsKey(name) ? algorithms().get(name) : () -> named(name));
          }
          for (Map.Entry<String, Supplier<MatchingAlgorithm>> algorithm : chosen.entrySet()) {
            for (long evaluations : budgets) {
              long classSeed = seed;
              lines.add(pool.submit(() -> {
                Grouping grouping = algorithm.getValue().get().solve(problem,
                    MatchingBudget.evaluations(evaluations), new Random(classSeed * 100 + 1));
                return String.format(Locale.ROOT, "CONV %d,%.2f,%d,%s,%d,%.4f", students, separations, classSeed,
                    algorithm.getKey(), evaluations, MatchingCost.cost(problem, grouping));
              }));
            }
          }
        }
      }
    }
    for (Future<String> line : lines) {
      System.out.println(line.get());
    }
    pool.shutdown();
  }

  // the colony in cooling rounds, several first-round lengths and stop thresholds, capped at -Dcap calculations
  @Test
  void adaptive() throws Exception {
    long cap = Long.getLong("cap", 6_400_000);
    List<String> variants = List.of(System.getProperty("variants", "bee:200000:0.005").split(";"));
    ExecutorService pool = Executors.newFixedThreadPool(THREADS);
    List<Future<String>> lines = new ArrayList<>();
    for (int students : new int[] { 40, 80, 120 }) {
      for (double separations : new double[] { 0.05, 0.15 }) {
        for (long seed = 201; seed <= 205; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(students, separations, seed, 3, 4, 5);
          for (String variant : variants) {
            long classSeed = seed;
            lines.add(pool.submit(() -> {
              String[] parts = variant.split(":");
              MatchingBudget budget = MatchingBudget.evaluations(cap);
              Random random = new Random(classSeed * 100 + 1);
              Grouping grouping;
              int rounds = 0;
              if (parts[0].equals("bee")) {
                AdaptiveBeeColony colony = new AdaptiveBeeColony(BeeColonyMatching.DEFAULTS,
                    new AdaptiveBeeColony.Rounds(Long.parseLong(parts[1]), 2, Double.parseDouble(parts[2])));
                grouping = colony.solve(problem, budget, random);
                rounds = colony.lastRounds;
              } else {
                AdaptiveAnts ants = new AdaptiveAnts(AntColonyMatching.DEFAULTS, new AdaptiveAnts.Stop(
                    Long.parseLong(parts[1]), Double.parseDouble(parts[2]), Double.parseDouble(parts[3])));
                grouping = ants.solve(problem, budget, random);
              }
              return String.format(Locale.ROOT, "ADAPT %d,%.2f,%d,%s,%d,%d,%.4f", students, separations, classSeed,
                  variant, budget.getUsed(), rounds, MatchingCost.cost(problem, grouping));
            }));
          }
        }
      }
    }
    for (Future<String> line : lines) {
      System.out.println(line.get());
    }
    pool.shutdown();
  }

  // named algorithms on every size with its own count, -Druns runs per class
  @Test
  void arena() throws Exception {
    Map<Integer, Long> budgets = new LinkedHashMap<>();
    for (String pair : System.getProperty("budgetBySize", "40:800000").split(",")) {
      budgets.put(Integer.parseInt(pair.split(":")[0]), Long.parseLong(pair.split(":")[1]));
    }
    List<String> names = List.of(System.getProperty("variants", "bee,annealing").split(";"));
    int runs = Integer.getInteger("runs", 2);
    int classes = Integer.getInteger("classes", 5);
    ExecutorService pool = Executors.newFixedThreadPool(THREADS);
    List<Future<String>> lines = new ArrayList<>();
    for (Map.Entry<Integer, Long> size : budgets.entrySet()) {
      for (double separations : new double[] { 0.05, 0.15 }) {
        for (long seed = 201; seed < 201 + classes; seed++) {
          MatchingProblem problem = MatchingTestData.randomProblem(size.getKey(), separations, seed, 3, 4, 5);
          for (int run = 1; run <= runs; run++) {
            for (String name : names) {
              long classSeed = seed;
              int runNumber = run;
              lines.add(pool.submit(() -> {
                Grouping grouping = named(name).solve(problem, MatchingBudget.evaluations(size.getValue()),
                    new Random(classSeed * 100 + runNumber));
                return String.format(Locale.ROOT, "ARENA %d,%.2f,%d,%d,%s,%.4f", size.getKey(), separations,
                    classSeed, runNumber, name, MatchingCost.cost(problem, grouping));
              }));
            }
          }
        }
      }
    }
    for (Future<String> line : lines) {
      System.out.println(line.get());
    }
    pool.shutdown();
  }

  private static MatchingAlgorithm named(String name) {
    String[] parts = name.split(":");
    return switch (parts[0]) {
      case "bee" -> new BeeColonyMatching();
      case "pure" -> new BeeColonyMatching(BeeColonyMatching.DEFAULTS.withTemperature(0));
      case "annealing" -> new SimulatedAnnealingMatching();
      case "ants" -> new AntColonyMatching();
      case "moves" -> new BeeColonyMoves(BeeColonyMatching.DEFAULTS, Double.parseDouble(parts[1]), false);
      case "fading" -> new BeeColonyMoves(BeeColonyMatching.DEFAULTS, Double.parseDouble(parts[1]), true);
      default -> throw new IllegalArgumentException(name);
    };
  }

  private static int[] sizes() {
    return java.util.Arrays.stream(System.getProperty("sizes", "40,80,120").split(","))
        .mapToInt(Integer::parseInt).toArray();
  }

  private static final class Arrays {

    static long[] budgets() {
      String value = System.getProperty("budgets", "1000000,2000000,4000000,8000000,16000000,32000000");
      return java.util.Arrays.stream(value.split(",")).mapToLong(Long::parseLong).toArray();
    }

  }

}
