package com.studymatch.matching;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// scratch: the hybrid bee colony where a share of the steps moves a student to another group, so sizes can change
final class BeeColonyMoves implements MatchingAlgorithm {

  private final GreedyMatching greedy = new GreedyMatching();
  private final BeeColonyMatching.Settings settings;
  private final double moveShare;
  // the move share falls to 0 as the budget runs out
  private final boolean fading;

  BeeColonyMoves(BeeColonyMatching.Settings settings, double moveShare, boolean fading) {
    this.settings = settings;
    this.moveShare = moveShare;
    this.fading = fading;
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

    while (!budget.isExhausted()) {
      for (int source = 0; source < sources.size(); source++) {
        trials[source] = forage(problem, sources, source, budget, random) ? 0 : trials[source] + 1;
      }
      for (int onlooker = 0; onlooker < sources.size(); onlooker++) {
        int source = chooseByQuality(sources, random);
        trials[source] = forage(problem, sources, source, budget, random) ? 0 : trials[source] + 1;
      }
      for (TrackedCost source : sources) {
        if (source.total() < bestCost) {
          best = source.grouping();
          bestCost = source.total();
        }
      }
      for (int source = 0; source < sources.size(); source++) {
        if (trials[source] > settings.limit()) {
          sources.set(source, new TrackedCost(problem, greedy.solve(problem, budget, random)));
          trials[source] = 0;
        }
      }
    }
    return best;
  }

  private boolean forage(MatchingProblem problem, List<TrackedCost> sources, int index, MatchingBudget budget,
      Random random) {
    TrackedCost source = sources.get(index);
    double pick = random.nextDouble();
    Step step;
    if (pick < settings.partnerShare()) {
      step = Step.learnPair(problem, source, sources.get(random.nextInt(sources.size())), random);
    } else if (pick < settings.partnerShare() + moveShare * (fading ? 1 - budget.progress() : 1)) {
      int student = random.nextInt(problem.size());
      step = new Step.Move(student, source.groupOf(student), random.nextInt(problem.getGroupCount()));
    } else {
      step = new Step.Swap(random.nextInt(problem.size()), random.nextInt(problem.size()));
    }
    if (step == null || !step.allowed(problem, source) || !budget.spend()) {
      return false;
    }
    double before = source.total();
    double after = step.apply(source);
    if (after < before) {
      return true;
    }
    double temperature = settings.temperature() * Math.pow(0.001, budget.progress());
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
