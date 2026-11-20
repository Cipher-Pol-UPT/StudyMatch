package com.studymatch.matching;

import java.util.Random;

// start from greedy, try random swaps and moves, and sometimes keep a worse one so it doesn't get stuck
public final class SimulatedAnnealingMatching implements MatchingAlgorithm {

  // hot at the start (accepts almost anything), cold at the end (only improvements)
  static final double START_TEMPERATURE = 1.0;
  static final double END_TEMPERATURE = 0.001;
  // moves that break a rule aren't evaluated, this stops the loop if nearly all of them do
  static final int MAX_FAILED_TRIES = 10_000;

  private final GreedyMatching greedy = new GreedyMatching();

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    Grouping start = greedy.solve(problem, budget, random);
    if (problem.getGroupCount() < 2) {
      return start;
    }
    TrackedCost current = new TrackedCost(problem, start);
    double currentCost = current.total();
    Grouping best = start;
    double bestCost = currentCost;
    int failedTries = 0;

    while (!budget.isExhausted()) {
      int student = random.nextInt(problem.size());
      int from = current.groupOf(student);
      int other = -1;
      int to;

      if (random.nextBoolean()) {
        // swap with someone in another group
        other = random.nextInt(problem.size());
        to = current.groupOf(other);
        if (to == from || !current.canJoin(student, to, other) || !current.canJoin(other, from, student)) {
          if (++failedTries > MAX_FAILED_TRIES) {
            break;
          }
          continue;
        }
      } else {
        // move to another group, if both sizes stay in the range
        to = random.nextInt(problem.getGroupCount());
        if (to == from || current.size(from) - 1 < problem.getMinSize()
            || current.size(to) + 1 > problem.getMaxSize() || !current.canJoin(student, to, -1)) {
          if (++failedTries > MAX_FAILED_TRIES) {
            break;
          }
          continue;
        }
      }
      failedTries = 0;
      if (!budget.spend()) {
        break;
      }

      double cost = other >= 0 ? current.swap(student, other) : current.move(student, to);
      double increase = cost - currentCost;
      if (increase <= 0 || random.nextDouble() < Math.exp(-increase / temperature(budget))) {
        currentCost = cost;
        if (cost < bestCost) {
          best = current.grouping();
          bestCost = cost;
        }
      } else if (other >= 0) {
        current.swap(student, other);
      } else {
        current.move(student, from);
      }
    }
    return best;
  }

  // cools geometrically from the start to the end temperature as the budget runs out
  private static double temperature(MatchingBudget budget) {
    return START_TEMPERATURE * Math.pow(END_TEMPERATURE / START_TEMPERATURE, budget.progress());
  }

}
