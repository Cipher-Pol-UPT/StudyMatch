package com.studymatch.matching;

import java.util.Random;
import java.util.function.BooleanSupplier;

// tabu search: each step makes the best of a sample of swaps even if it's worse, then the two students can't move
// for tenure steps, so it can't just undo it; a tabu swap is still allowed if it beats the best so far
final class TabuSearch {

  // the best grouping found, how many cost calculations it took, and whether the budget ran out
  record Outcome(TrackedCost best, int evaluations, boolean outOfBudget) {
  }

  private TabuSearch() {
  }

  // stops after maxSteps steps, or after patience steps in a row without a new best
  static Outcome search(MatchingProblem problem, Grouping start, int maxSteps, int patience, int tenure, int sample,
      double targetedShare, Random random, BooleanSupplier mayStep) {
    TrackedCost tracked = new TrackedCost(problem, start);
    Grouping best = start;
    double bestCost = tracked.total();
    int[] tabuUntil = new int[problem.size()];
    int evaluations = 0;
    int stepsWithoutBetter = 0;
    boolean outOfBudget = false;

    for (int step = 0; step < maxSteps && stepsWithoutBetter < patience && !outOfBudget; step++) {
      int chosen = -1;
      int chosenOther = -1;
      double chosenCost = Double.POSITIVE_INFINITY;
      for (int tried = 0; tried < sample; tried++) {
        int student = random.nextDouble() < targetedShare ? tracked.memberOfCostlyGroup(random)
            : random.nextInt(problem.size());
        int other = random.nextInt(problem.size());
        int from = tracked.groupOf(student);
        int to = tracked.groupOf(other);
        if (from == to || !tracked.canJoin(student, to, other) || !tracked.canJoin(other, from, student)) {
          continue;
        }
        if (!mayStep.getAsBoolean()) {
          outOfBudget = true;
          break;
        }
        evaluations++;
        double cost = tracked.swap(student, other);
        tracked.swap(student, other);
        boolean tabu = tabuUntil[student] > step || tabuUntil[other] > step;
        if ((!tabu || cost < bestCost) && cost < chosenCost) {
          chosen = student;
          chosenOther = other;
          chosenCost = cost;
        }
      }
      if (chosen < 0) {
        stepsWithoutBetter++;
        continue;
      }
      double cost = tracked.swap(chosen, chosenOther);
      tabuUntil[chosen] = step + tenure;
      tabuUntil[chosenOther] = step + tenure;
      if (cost < bestCost) {
        best = tracked.grouping();
        bestCost = cost;
        stepsWithoutBetter = 0;
      } else {
        stepsWithoutBetter++;
      }
    }
    if (bestCost < tracked.total()) {
      tracked = new TrackedCost(problem, best);
    }
    return new Outcome(tracked, evaluations, outOfBudget);
  }

}
