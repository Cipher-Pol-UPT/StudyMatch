package com.studymatch.matching;

import java.util.Random;

// scratch: the hybrid ants with a stop rule. A new best only counts when it's better by more than tolerance
// (relative); the colony stops once it has gone ratio times as long without one as it took to find it, and at least
// floor calculations, or when the budget (the cap) runs out
final class AdaptiveAnts implements MatchingAlgorithm {

  record Stop(long floor, double ratio, double tolerance) {
  }

  private final AntColonyMatching.Settings settings;
  private final LocalSearch localSearch;
  private final Stop stop;
  long lastUsed;

  AdaptiveAnts(AntColonyMatching.Settings settings, Stop stop) {
    this.settings = settings;
    this.localSearch = new LocalSearch(settings.localSearch());
    this.stop = stop;
  }

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    Pheromone pheromone = new Pheromone(problem.size(), settings.minPheromone());
    Ant ant = new Ant(problem, pheromone, settings);
    Grouping best = null;
    double bestCost = Double.POSITIVE_INFINITY;
    // the last time the best got better by more than the tolerance
    double markedCost = Double.POSITIVE_INFINITY;
    long markedAt = 0;
    int rounds = 0;
    int roundsWithoutBetter = 0;

    while (!budget.isExhausted()) {
      long idle = budget.getUsed() - markedAt;
      if (best != null && idle >= stop.floor() && idle >= stop.ratio() * markedAt) {
        break;
      }
      TrackedCost champion = round(problem, ant, budget, random);
      if (champion == null) {
        continue;
      }
      double cost = champion.total();
      if (cost < markedCost * (1 - stop.tolerance())) {
        markedCost = cost;
        markedAt = budget.getUsed();
      }
      if (cost < bestCost) {
        best = champion.grouping();
        bestCost = cost;
        roundsWithoutBetter = 0;
      } else {
        roundsWithoutBetter++;
      }
      boolean fromBest = ++rounds % settings.globalBestEvery() == 0;
      pheromone.reinforce(fromBest ? best : champion.grouping(), fromBest ? bestCost : cost, settings.evaporation());
      if (roundsWithoutBetter >= settings.stagnationRounds()) {
        pheromone.reset();
        roundsWithoutBetter = 0;
      }
    }
    lastUsed = budget.getUsed();
    return best != null ? best : new GreedyMatching().solve(problem, budget, random);
  }

  private TrackedCost round(MatchingProblem problem, Ant ant, MatchingBudget budget, Random random) {
    Grouping roundBest = null;
    double roundBestCost = Double.POSITIVE_INFINITY;
    for (int built = 0; built < settings.ants() && !budget.isExhausted(); built++) {
      int[] groupOf = ant.build(random);
      if (groupOf == null || !budget.spend()) {
        continue;
      }
      Grouping grouping = new Grouping(groupOf, problem.getGroupCount());
      double cost = new TrackedCost(problem, grouping).total();
      if (cost < roundBestCost) {
        roundBest = grouping;
        roundBestCost = cost;
      }
    }
    return roundBest == null ? null : localSearch.polish(problem, roundBest, random, budget::spend).polished();
  }

}
