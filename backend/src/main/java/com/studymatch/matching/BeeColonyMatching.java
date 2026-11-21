package com.studymatch.matching;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

// Artificial Bee Colony (Karaboga): food sources are groupings; employed bees try a change on their own source,
// onlookers visit the better sources more often, and a source nobody improves for a while is left for a new one
public final class BeeColonyMatching implements MatchingAlgorithm {

  // sources: food sources (and employed bees); limit: tries without improving before a scout replaces a source;
  // partnerShare: changes that copy a pairing from another source instead of a random step;
  // moveShare: random steps that move a student instead of swapping two
  public record Settings(int sources, int limit, double partnerShare, double moveShare) {
  }

  // from MatchingTuning: a long limit mattered most (100 was far worse), learning from partners helped; on 80
  // students fewer sources and swaps only were better (moves hurt here like they did for the ants)
  public static final Settings DEFAULTS = new Settings(10, 3_000, 0.9, 0);

  private final GreedyMatching greedy = new GreedyMatching();
  private final Settings settings;

  public BeeColonyMatching() {
    this(DEFAULTS);
  }

  public BeeColonyMatching(Settings settings) {
    this.settings = settings;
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
    Grouping best = null;
    double bestCost = Double.POSITIVE_INFINITY;

    while (!budget.isExhausted()) {
      // employed bees, one per source
      for (int source = 0; source < sources.size(); source++) {
        trials[source] = forage(problem, sources, source, budget, random) ? 0 : trials[source] + 1;
      }
      // onlookers, more often to the better sources
      for (int onlooker = 0; onlooker < sources.size(); onlooker++) {
        int source = chooseByQuality(sources, random);
        trials[source] = forage(problem, sources, source, budget, random) ? 0 : trials[source] + 1;
      }
      for (int source = 0; source < sources.size(); source++) {
        TrackedCost food = sources.get(source);
        if (food.total() < bestCost) {
          best = food.grouping();
          bestCost = food.total();
        }
        // scouts: an exhausted source is left for a new one
        if (trials[source] > settings.limit()) {
          sources.set(source, new TrackedCost(problem, greedy.solve(problem, budget, random)));
          trials[source] = 0;
        }
      }
    }
    return best != null ? best : sources.getFirst().grouping();
  }

  // one bee tries one change on the source and keeps it if it's better; true when it was
  private boolean forage(MatchingProblem problem, List<TrackedCost> sources, int index, MatchingBudget budget,
      Random random) {
    TrackedCost source = sources.get(index);
    Step step = random.nextDouble() < settings.partnerShare()
        ? Step.learnPair(problem, source, sources.get(random.nextInt(sources.size())), random)
        : randomStep(problem, source, random);
    if (step == null || !step.allowed(problem, source) || !budget.spend()) {
      return false;
    }
    double before = source.total();
    if (step.apply(source) < before) {
      return true;
    }
    step.undo(source);
    return false;
  }

  private Step randomStep(MatchingProblem problem, TrackedCost source, Random random) {
    int student = random.nextInt(problem.size());
    if (random.nextDouble() < settings.moveShare()) {
      return new Step.Move(student, source.groupOf(student), random.nextInt(problem.getGroupCount()));
    }
    return new Step.Swap(student, random.nextInt(problem.size()));
  }

  // roulette by 1 / (1 + cost), so cheaper sources get more onlookers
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
