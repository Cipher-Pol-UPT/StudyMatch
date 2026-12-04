package com.studymatch.matching;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;

import org.junit.jupiter.api.Test;

import com.studymatch.matching.MatchingProblem.Member;

// scratch: whole generations on realistic editions, wall time and total cost over the pools
class MatchingRealistic {

  // -Deffort and -DmaxSeconds like the properties in the app, -Dcores to pretend the machine has fewer cores
  private static GroupGenerator generator() {
    GroupGenerator.Search search = new GroupGenerator.Search(Long.getLong("effort", 250),
        Duration.ofMillis(Math.round(Double.parseDouble(System.getProperty("maxSeconds", "10")) * 1000)), 400_000);
    Integer cores = Integer.getInteger("cores");
    return cores == null ? new GroupGenerator(BeeColonyMatching::new, search)
        : new GroupGenerator(BeeColonyMatching::new, search, cores);
  }

  private record Scenario(String name, int classes, int perClass, boolean history, boolean sameClass) {
  }

  @Test
  void realistic() {
    List<Scenario> scenarios = List.of(
        new Scenario("20 with history", 1, 20, true, false),
        new Scenario("40 with history", 1, 40, true, false),
        new Scenario("120 mixed, history", 4, 30, true, false),
        new Scenario("4 classes of 30 apart", 4, 30, true, true),
        new Scenario("120 first year", 1, 120, false, false),
        new Scenario("160 first year", 1, 160, false, false),
        new Scenario("280 first year", 1, 280, false, false));
    GroupGenerator generator = generator();
    String only = System.getProperty("only", "");
    int seeds = Integer.getInteger("seeds", 3);
    for (Scenario scenario : scenarios) {
      if (!only.isEmpty() && !scenario.name().equals(only)) {
        continue;
      }
      for (long seed = 301; seed < 301 + seeds; seed++) {
        Random random = new Random(seed);
        List<Candidate> candidates = new ArrayList<>();
        for (int c = 0; c < scenario.classes(); c++) {
          for (int i = 0; i < scenario.perClass(); i++) {
            Candidate.Traits traits = random.nextDouble() < 0.1 ? null
                : new Candidate.Traits(random.nextDouble(), random.nextDouble(), random.nextDouble(),
                    random.nextDouble(), random.nextDouble());
            Double attendance = scenario.history() && random.nextDouble() > 0.1 ? 30 + 70 * random.nextDouble() : null;
            Double level = scenario.history() && random.nextDouble() > 0.15 ? 8 + 10 * random.nextDouble() : null;
            candidates.add(new Candidate(traits, level, attendance, 1 | (random.nextBoolean() ? 2 : 0),
                String.valueOf((char) ('A' + c))));
          }
        }
        List<int[]> separations = new ArrayList<>();
        for (int a = 0; a < candidates.size(); a++) {
          for (int b = a + 1; b < candidates.size(); b++) {
            if (random.nextDouble() < 0.015) {
              separations.add(new int[] { a, b });
            }
          }
        }
        long start = System.nanoTime();
        List<List<Integer>> groups;
        try {
          groups = generator.generate(candidates, separations, 3, 4, 5, scenario.sameClass(), new Random(seed));
        } catch (UnmetSeparationsException e) {
          System.out.printf(Locale.ROOT, "REAL %s,%d,unmet%n", scenario.name(), seed);
          continue;
        }
        long millis = (System.nanoTime() - start) / 1_000_000;
        System.out.printf(Locale.ROOT, "REAL %s,%d,%d,%.4f%n", scenario.name(), seed, millis,
            cost(candidates, separations, groups, scenario.sameClass()));
      }
    }
  }

  // the cost of each pool's groups, added up
  private static double cost(List<Candidate> candidates, List<int[]> separations, List<List<Integer>> groups,
      boolean sameClass) {
    List<Member> members = EditionScores.members(candidates);
    double total = 0;
    for (List<Integer> pool : PoolPlanner.plan(candidates, 3, 4, 5, sameClass)) {
      Map<Integer, Integer> position = new HashMap<>();
      for (int i = 0; i < pool.size(); i++) {
        position.put(pool.get(i), i);
      }
      List<List<Integer>> poolGroups = groups.stream().filter(group -> position.containsKey(group.getFirst())).toList();
      int[] groupOf = new int[pool.size()];
      for (int g = 0; g < poolGroups.size(); g++) {
        for (int student : poolGroups.get(g)) {
          groupOf[position.get(student)] = g;
        }
      }
      List<int[]> within = separations.stream()
          .filter(pair -> position.containsKey(pair[0]) && position.containsKey(pair[1]))
          .map(pair -> new int[] { position.get(pair[0]), position.get(pair[1]) }).toList();
      MatchingProblem problem = new MatchingProblem(pool.stream().map(members::get).toList(), within, 3, 4, 5);
      total += MatchingCost.cost(problem, new Grouping(groupOf, poolGroups.size()));
    }
    return total;
  }

}
