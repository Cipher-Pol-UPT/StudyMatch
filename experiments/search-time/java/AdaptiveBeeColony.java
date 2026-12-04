package com.studymatch.matching;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// scratch: the hybrid bee colony in cooling rounds. Each round cools from the temperature to a thousandth of it; the
// colony keeps its sources between rounds, each round is twice as long, and it stops when a round improves the best
// by less than tolerance (relative), or when the budget (the cap) runs out
final class AdaptiveBeeColony implements MatchingAlgorithm {

  record Rounds(long first, double growth, double tolerance) {
  }

  private final GreedyMatching greedy = new GreedyMatching();
  private final BeeColonyMatching.Settings settings;
  private final Rounds rounds;
  long lastUsed;
  int lastRounds;

  AdaptiveBeeColony(BeeColonyMatching.Settings settings, Rounds rounds) {
    this.settings = settings;
    this.rounds = rounds;
  }

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    List<TrackedCost> sources = new ArrayList<>();
    for (int source = 0; source < settings.sources(); source++) {
      sources.add(new TrackedCost(problem, greedy.solve(problem, budget, random)));
    }
    if (problem.getGroupCount() < 2) {
      return sources.getFirst().grouping();
    }
    int[] trials = new int[sources.size()];
    Grouping best = sources.getFirst().grouping();
    double bestCost = sources.getFirst().total();
    for (TrackedCost source : sources) {
      if (source.total() < bestCost) {
        best = source.grouping();
        bestCost = source.total();
      }
    }

    long roundStart = budget.getUsed();
    long roundLength = rounds.first();
    double roundStartBest = bestCost;
    int round = 1;
    while (!budget.isExhausted()) {
      double progress = Math.min(1, (double) (budget.getUsed() - roundStart) / roundLength);
      if (progress >= 1) {
        if (roundStartBest - bestCost <= rounds.tolerance() * roundStartBest) {
          break;
        }
        roundStart = budget.getUsed();
        roundLength = Math.round(roundLength * rounds.growth());
        roundStartBest = bestCost;
        round++;
        progress = 0;
      }
      double temperature = settings.temperature() * Math.pow(0.001, progress);
      forageRound(problem, sources, trials, budget, random, temperature);
      for (TrackedCost source : sources) {
        if (source.total() < bestCost) {
          best = source.grouping();
          bestCost = source.total();
        }
      }
      scout(problem, sources, trials, budget, random);
    }
    lastUsed = budget.getUsed();
    lastRounds = round;
    return best;
  }

  private void forageRound(MatchingProblem problem, List<TrackedCost> sources, int[] trials, MatchingBudget budget,
      Random random, double temperature) {
    for (int source = 0; source < sources.size(); source++) {
      trials[source] = forage(problem, sources, source, budget, random, temperature) ? 0 : trials[source] + 1;
    }
    for (int onlooker = 0; onlooker < sources.size(); onlooker++) {
      int source = chooseByQuality(sources, random);
      trials[source] = forage(problem, sources, source, budget, random, temperature) ? 0 : trials[source] + 1;
    }
  }

  private void scout(MatchingProblem problem, List<TrackedCost> sources, int[] trials, MatchingBudget budget,
      Random random) {
    for (int source = 0; source < sources.size(); source++) {
      if (trials[source] > settings.limit()) {
        sources.set(source, new TrackedCost(problem, greedy.solve(problem, budget, random)));
        trials[source] = 0;
      }
    }
  }

  private boolean forage(MatchingProblem problem, List<TrackedCost> sources, int index, MatchingBudget budget,
      Random random, double temperature) {
    TrackedCost source = sources.get(index);
    Step step = random.nextDouble() < settings.partnerShare()
        ? Step.learnPair(problem, source, sources.get(random.nextInt(sources.size())), random)
        : new Step.Swap(random.nextInt(problem.size()), random.nextInt(problem.size()));
    if (step == null || !step.allowed(problem, source) || !budget.spend()) {
      return false;
    }
    double before = source.total();
    double after = step.apply(source);
    if (after < before) {
      return true;
    }
    if (!(random.nextDouble() < Math.exp(-(after - before) / temperature))) {
      step.undo(source);
    }
    return false;
  }

  private static int chooseByQuality(List<TrackedCost> sources, Random random) {
    double total = 0;
    for (TrackedCost source : sources) {
      total += 1 / (1 + source.total());
    }
    double spin = random.nextDouble() * total;
    for (int index = 0; index < sources.size(); index++) {
      spin -= 1 / (1 + sources.get(index).total());
      if (spin < 0) {
        return index;
      }
    }
    return sources.size() - 1;
  }

}
