package com.studymatch.matching;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;

// ants build groupings and leave pheromone on pairs that worked well together, later ants follow it
public final class AntColonyMatching implements MatchingAlgorithm {

  static final int ANTS = 10;
  // how much the pheromone and the cost increase weigh when an ant picks a group
  static final double PHEROMONE_POWER = 1;
  static final double HEURISTIC_POWER = 2;
  static final double EVAPORATION = 0.1;
  // MAX-MIN: pheromone stays in this range, so one early lucky grouping can't take over
  static final double MIN_PHEROMONE = 0.01;
  static final double MAX_PHEROMONE = 1;
  // rounds in a row where every ant hit a dead end before giving up
  static final int MAX_EMPTY_ROUNDS = 20;
  // swaps the round's best ant tries before it leaves pheromone
  static final int LOCAL_SEARCH_STEPS = 200;

  private final GreedyMatching greedy = new GreedyMatching();

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    double[][] pheromone = new double[problem.size()][problem.size()];
    for (double[] row : pheromone) {
      Arrays.fill(row, MAX_PHEROMONE);
    }
    Grouping best = null;
    double bestCost = Double.POSITIVE_INFINITY;
    int emptyRounds = 0;

    while (!budget.isExhausted()) {
      Grouping roundBest = null;
      double roundBestCost = Double.POSITIVE_INFINITY;
      for (int ant = 0; ant < ANTS && !budget.isExhausted(); ant++) {
        int[] groupOf = build(problem, pheromone, random);
        if (groupOf == null || !budget.spend()) {
          continue;
        }
        Grouping grouping = new Grouping(groupOf, problem.getGroupCount());
        double cost = MatchingCost.cost(problem, grouping);
        if (cost < roundBestCost) {
          roundBest = grouping;
          roundBestCost = cost;
        }
      }

      if (roundBest == null) {
        if (++emptyRounds >= MAX_EMPTY_ROUNDS) {
          throw new IllegalStateException("the separations leave no valid grouping");
        }
        continue;
      }
      emptyRounds = 0;
      TrackedCost polished = improve(problem, roundBest, budget, random);
      roundBest = polished.grouping();
      roundBestCost = polished.total();
      if (roundBestCost < bestCost) {
        best = roundBest;
        bestCost = roundBestCost;
      }
      updatePheromone(pheromone, roundBest, roundBestCost);
    }
    // the budget ran out before any ant finished
    return best != null ? best : greedy.solve(problem, budget, random);
  }

  // one ant: each student goes to a group picked at random, likelier where the pheromone is high and the cost low
  private static int[] build(MatchingProblem problem, double[][] pheromone, Random random) {
    int groups = problem.getGroupCount();
    int[] capacity = problem.groupSizes();
    List<GroupDraft> drafts = new ArrayList<>();
    for (int group = 0; group < groups; group++) {
      drafts.add(new GroupDraft(problem));
    }
    int[] groupOf = new int[problem.size()];
    double[] weights = new double[groups];

    for (int student : problem.placingOrder(random)) {
      double total = 0;
      for (int group = 0; group < groups; group++) {
        weights[group] = 0;
        GroupDraft draft = drafts.get(group);
        if (draft.size() >= capacity[group] || separatedFromAnyone(problem, student, draft.students())) {
          continue;
        }
        double increase = draft.costWith(student) - draft.cost();
        weights[group] = Math.pow(attraction(pheromone[student], draft.students()), PHEROMONE_POWER)
            * Math.pow(Math.exp(-increase), HEURISTIC_POWER);
        total += weights[group];
      }
      if (total == 0) {
        return null;
      }

      int chosen = pick(weights, total, random);
      drafts.get(chosen).add(student);
      groupOf[student] = chosen;
    }
    return groupOf;
  }

  // the mean pheromone between the student and the group's members, 1 for an empty group
  private static double attraction(double[] pheromone, List<Integer> members) {
    if (members.isEmpty()) {
      return 1;
    }
    double sum = 0;
    for (int member : members) {
      sum += pheromone[member];
    }
    return sum / members.size();
  }

  private static boolean separatedFromAnyone(MatchingProblem problem, int student, List<Integer> members) {
    for (int member : members) {
      if (problem.separated(student, member)) {
        return true;
      }
    }
    return false;
  }

  // roulette wheel: each group's chance is its share of the total weight
  private static int pick(double[] weights, double total, Random random) {
    double spin = random.nextDouble() * total;
    int last = -1;
    for (int group = 0; group < weights.length; group++) {
      if (weights[group] == 0) {
        continue;
      }
      last = group;
      spin -= weights[group];
      if (spin < 0) {
        return group;
      }
    }
    return last;
  }

  // local search: random swaps between groups, keeping the ones that lower the cost
  private static TrackedCost improve(MatchingProblem problem, Grouping grouping, MatchingBudget budget,
      Random random) {
    TrackedCost tracked = new TrackedCost(problem, grouping);
    double cost = tracked.total();
    for (int step = 0; step < LOCAL_SEARCH_STEPS; step++) {
      int student = random.nextInt(problem.size());
      int other = random.nextInt(problem.size());
      int from = tracked.groupOf(student);
      int to = tracked.groupOf(other);
      if (from == to || !tracked.canJoin(student, to, other) || !tracked.canJoin(other, from, student)) {
        continue;
      }
      if (!budget.spend()) {
        break;
      }
      double swapped = tracked.swap(student, other);
      if (swapped < cost) {
        cost = swapped;
      } else {
        tracked.swap(student, other);
      }
    }
    return tracked;
  }

  // everything evaporates a bit, then the round's best ant marks the pairs it put together
  private static void updatePheromone(double[][] pheromone, Grouping best, double cost) {
    double deposit = 1 / (1 + cost);
    for (int first = 0; first < pheromone.length; first++) {
      for (int second = 0; second < pheromone.length; second++) {
        double value = pheromone[first][second] * (1 - EVAPORATION);
        if (first != second && best.groupOf(first) == best.groupOf(second)) {
          value += deposit;
        }
        pheromone[first][second] = Math.clamp(value, MIN_PHEROMONE, MAX_PHEROMONE);
      }
    }
  }

}
