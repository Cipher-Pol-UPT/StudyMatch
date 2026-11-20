package com.studymatch.matching;

import static com.studymatch.matching.MatchingCost.canJoin;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

// FTTA's three training phases on random keys: each player is a number per student, sorting them gives the groups
public final class FttaMatching implements MatchingAlgorithm {

  static final int PLAYERS = 30;
  static final int TRAINING_GROUPS = 5;
  // individual training: the share of a player's numbers nudged, and by how much
  static final double TWEAK_SHARE = 0.1;
  static final double TWEAK_SIZE = 0.05;
  // the sorting doesn't know about separations, so breaking one costs this much
  static final double SEPARATION_PENALTY = 100;

  private final GreedyMatching greedy = new GreedyMatching();

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    Squad squad = new Squad(problem, budget);
    for (int player = 0; player < PLAYERS; player++) {
      double[] keys = new double[problem.size()];
      for (int student = 0; student < keys.length; student++) {
        keys[student] = random.nextDouble();
      }
      if (!squad.join(keys)) {
        break;
      }
    }
    if (squad.size() == 0) {
      return greedy.solve(problem, budget, random);
    }

    while (!budget.isExhausted()) {
      collectiveTraining(squad, random);
      groupTraining(squad, random);
      individualTraining(squad, random);
    }

    Grouping best = new Grouping(squad.decode(squad.player(squad.star())), problem.getGroupCount());
    repair(problem, best, random);
    return MatchingCost.isValid(problem, best) ? best : greedy.solve(problem, budget, random);
  }

  // everyone learns from the star: a random part of the way towards the best player
  private static void collectiveTraining(Squad squad, Random random) {
    int star = squad.star();
    for (int player = 0; player < squad.size(); player++) {
      if (player != star && !squad.train(player, towards(squad.player(player), squad.player(star), random))) {
        return;
      }
    }
  }

  // small random training groups, each follows its own leader, so different ideas survive
  private static void groupTraining(Squad squad, Random random) {
    List<Integer> order = new ArrayList<>();
    for (int player = 0; player < squad.size(); player++) {
      order.add(player);
    }
    Collections.shuffle(order, random);
    int groupSize = Math.ceilDiv(order.size(), TRAINING_GROUPS);

    for (int start = 0; start < order.size(); start += groupSize) {
      List<Integer> group = order.subList(start, Math.min(start + groupSize, order.size()));
      int leader = group.stream().min(Comparator.comparingDouble(squad::score)).orElseThrow();
      for (int player : group) {
        if (player != leader && !squad.train(player, towards(squad.player(player), squad.player(leader), random))) {
          return;
        }
      }
    }
  }

  // fine-tuning: each player nudges a few of its own numbers
  private static void individualTraining(Squad squad, Random random) {
    for (int player = 0; player < squad.size(); player++) {
      double[] keys = squad.player(player).clone();
      for (int student = 0; student < keys.length; student++) {
        if (random.nextDouble() < TWEAK_SHARE) {
          keys[student] = Math.clamp(keys[student] + random.nextGaussian() * TWEAK_SIZE, 0, 1);
        }
      }
      if (!squad.train(player, keys)) {
        return;
      }
    }
  }

  private static double[] towards(double[] keys, double[] target, Random random) {
    double[] moved = new double[keys.length];
    for (int student = 0; student < keys.length; student++) {
      moved[student] = keys[student] + random.nextDouble() * (target[student] - keys[student]);
    }
    return moved;
  }

  // swaps one of each separated pair out of the group, if somewhere takes them without breaking another
  private static void repair(MatchingProblem problem, Grouping grouping, Random random) {
    for (int round = 0; round < problem.getSeparations().size(); round++) {
      int[] broken = problem.getSeparations().stream()
          .filter(pair -> grouping.groupOf(pair[0]) == grouping.groupOf(pair[1]))
          .findFirst().orElse(null);
      if (broken == null) {
        return;
      }
      int student = broken[0];
      int from = grouping.groupOf(student);
      int start = random.nextInt(problem.size());
      boolean fixed = false;
      for (int i = 0; i < problem.size() && !fixed; i++) {
        int other = (start + i) % problem.size();
        int to = grouping.groupOf(other);
        if (to != from && canJoin(problem, grouping, student, to, other)
            && canJoin(problem, grouping, other, from, student)) {
          grouping.swap(student, other);
          fixed = true;
        }
      }
      if (!fixed) {
        return;
      }
    }
  }

  // the players and their scores; a new position is only kept if it scores better
  private static final class Squad {

    private final MatchingProblem problem;
    private final MatchingBudget budget;
    private final int[] sizes;
    private final List<double[]> players = new ArrayList<>();
    private final List<Double> scores = new ArrayList<>();

    Squad(MatchingProblem problem, MatchingBudget budget) {
      this.problem = problem;
      this.budget = budget;
      this.sizes = problem.groupSizes();
    }

    // false once the budget is gone
    boolean join(double[] keys) {
      if (!budget.spend()) {
        return false;
      }
      players.add(keys);
      scores.add(evaluate(keys));
      return true;
    }

    // false once the budget is gone
    boolean train(int player, double[] keys) {
      if (!budget.spend()) {
        return false;
      }
      double score = evaluate(keys);
      if (score < scores.get(player)) {
        players.set(player, keys);
        scores.set(player, score);
      }
      return true;
    }

    int size() {
      return players.size();
    }

    double[] player(int player) {
      return players.get(player);
    }

    double score(int player) {
      return scores.get(player);
    }

    int star() {
      int star = 0;
      for (int player = 1; player < size(); player++) {
        if (scores.get(player) < scores.get(star)) {
          star = player;
        }
      }
      return star;
    }

    // sort the students by their number, then fill the groups in that order up to their planned sizes
    int[] decode(double[] keys) {
      Integer[] order = new Integer[keys.length];
      for (int student = 0; student < keys.length; student++) {
        order[student] = student;
      }
      Arrays.sort(order, Comparator.comparingDouble(student -> keys[student]));

      int[] groupOf = new int[keys.length];
      int group = 0;
      int filled = 0;
      for (int student : order) {
        if (filled == sizes[group]) {
          group++;
          filled = 0;
        }
        groupOf[student] = group;
        filled++;
      }
      return groupOf;
    }

    private double evaluate(double[] keys) {
      Grouping grouping = new Grouping(decode(keys), problem.getGroupCount());
      long broken = problem.getSeparations().stream()
          .filter(pair -> grouping.groupOf(pair[0]) == grouping.groupOf(pair[1])).count();
      return MatchingCost.cost(problem, grouping) + SEPARATION_PENALTY * broken;
    }

  }

}
