package com.studymatch.matching;

import java.util.Random;

// start from greedy, try random swaps and moves, and sometimes keep a worse one so it doesn't get stuck
public final class SimulatedAnnealingMatching implements MatchingAlgorithm {

  // hot at the start (accepts almost anything), cold at the end (only improvements)
  static final double START_TEMPERATURE = 1.0;
  static final double END_TEMPERATURE = 0.001;
  // moves that break a rule aren't evaluated, this stops the loop if nearly all of them do
  static final int MAX_TRIES_PER_EVALUATION = 100;

  private final GreedyMatching greedy = new GreedyMatching();

  @Override
  public Grouping solve(MatchingProblem problem, long maxEvaluations, Random random) {
    Grouping current = greedy.solve(problem, maxEvaluations, random);
    if (problem.getGroupCount() < 2) {
      return current;
    }
    double currentCost = MatchingCost.cost(problem, current);
    Grouping best = current.copy();
    double bestCost = currentCost;

    double temperature = START_TEMPERATURE;
    double cooling = Math.pow(END_TEMPERATURE / START_TEMPERATURE, 1.0 / maxEvaluations);
    long evaluations = 0;
    long tries = 0;

    while (evaluations < maxEvaluations && tries < maxEvaluations * MAX_TRIES_PER_EVALUATION) {
      tries++;
      int student = random.nextInt(problem.size());
      int from = current.groupOf(student);
      Runnable undo;

      if (random.nextBoolean()) {
        // swap with someone in another group
        int other = random.nextInt(problem.size());
        int to = current.groupOf(other);
        if (to == from || !canJoin(problem, current, student, to, other)
            || !canJoin(problem, current, other, from, student)) {
          continue;
        }
        current.swap(student, other);
        undo = () -> current.swap(student, other);
      } else {
        // move to another group, if both sizes stay in the range
        int to = random.nextInt(problem.getGroupCount());
        if (to == from || current.size(from) - 1 < problem.getMinSize()
            || current.size(to) + 1 > problem.getMaxSize() || !canJoin(problem, current, student, to, -1)) {
          continue;
        }
        current.move(student, to);
        undo = () -> current.move(student, from);
      }

      double cost = MatchingCost.cost(problem, current);
      evaluations++;
      double increase = cost - currentCost;
      if (increase <= 0 || random.nextDouble() < Math.exp(-increase / temperature)) {
        currentCost = cost;
        if (cost < bestCost) {
          best = current.copy();
          bestCost = cost;
        }
      } else {
        undo.run();
      }
      temperature *= cooling;
    }
    return best;
  }

  // nobody in the group is separated from the student; leaving is the one who's swapping out
  private static boolean canJoin(MatchingProblem problem, Grouping grouping, int student, int group, int leaving) {
    for (int member : grouping.members(group)) {
      if (member != leaving && problem.separated(student, member)) {
        return false;
      }
    }
    return true;
  }

}
