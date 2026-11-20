package com.studymatch.matching;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.function.BooleanSupplier;
import java.util.stream.IntStream;

// ants build groupings and leave pheromone on pairs that worked well together, later ants follow it
public final class AntColonyMatching implements MatchingAlgorithm {

  // powers: how much the pheromone and the cost increase weigh when an ant picks a group;
  // minPheromone: MAX-MIN floor, so a pair is never ruled out for good; localSearchSteps: swaps the round's best tries;
  // moveShare: local search steps that move one student instead of swapping two (0 is swaps only);
  // targetedShare: local search steps that start from a group paying a penalty;
  // globalBestEvery: every this many rounds the best so far leaves the pheromone instead of the round's best;
  // stagnationRounds: rounds without a new best before the pheromone is reset;
  // fairnessWeight: how much an ant looks at the group averages while building (0 is not at all);
  // localSearchTemperature: above 0 the local search sometimes keeps a worse swap, like annealing;
  // tabuTenure: above 0 the local search is a tabu search, a swapped student can't move again for this many steps;
  // rotationShare: local search steps that rotate three students between three groups instead of swapping two;
  // localEvaporation: Ant Colony System, pheromone fades towards the floor on the pairs an ant just used
  public record Settings(int ants, double pheromonePower, double heuristicPower, double evaporation,
      double minPheromone, int localSearchSteps, double moveShare, double targetedShare, int globalBestEvery,
      int stagnationRounds, double fairnessWeight, double localSearchTemperature, int tabuTenure,
      double rotationShare, double localEvaporation) {

    // the same settings with one value changed
    public Settings withAnts(int value) {
      return new Settings(value, pheromonePower, heuristicPower, evaporation, minPheromone, localSearchSteps,
          moveShare, targetedShare, globalBestEvery, stagnationRounds, fairnessWeight, localSearchTemperature,
          tabuTenure, rotationShare, localEvaporation);
    }

    public Settings withPheromonePower(double value) {
      return new Settings(ants, value, heuristicPower, evaporation, minPheromone, localSearchSteps, moveShare,
          targetedShare, globalBestEvery, stagnationRounds, fairnessWeight, localSearchTemperature, tabuTenure,
          rotationShare, localEvaporation);
    }

    public Settings withLocalSearchSteps(int value) {
      return new Settings(ants, pheromonePower, heuristicPower, evaporation, minPheromone, value, moveShare,
          targetedShare, globalBestEvery, stagnationRounds, fairnessWeight, localSearchTemperature, tabuTenure,
          rotationShare, localEvaporation);
    }

    public Settings withMoveShare(double value) {
      return new Settings(ants, pheromonePower, heuristicPower, evaporation, minPheromone, localSearchSteps, value,
          targetedShare, globalBestEvery, stagnationRounds, fairnessWeight, localSearchTemperature, tabuTenure,
          rotationShare, localEvaporation);
    }

    // the knobs added after the first tuning: targeting, pheromone schedule, fairness while building, temperature
    public Settings withExtras(double targeted, int globalBest, int stagnation, double fairness,
        double temperature) {
      return new Settings(ants, pheromonePower, heuristicPower, evaporation, minPheromone, localSearchSteps,
          moveShare, targeted, globalBest, stagnation, fairness, temperature, tabuTenure, rotationShare,
          localEvaporation);
    }

    // the last three: tabu search, three way rotations, Ant Colony System local pheromone update
    public Settings withNewMoves(int tenure, double rotations, double localFade) {
      return new Settings(ants, pheromonePower, heuristicPower, evaporation, minPheromone, localSearchSteps,
          moveShare, targetedShare, globalBestEvery, stagnationRounds, fairnessWeight, localSearchTemperature,
          tenure, rotations, localFade);
    }

  }

  // from MatchingTuning: local search length mattered most, best around 10-20k swaps;
  // moves made it worse in the robustness check (the planned sizes are already the best ones), so swaps only;
  // third round: fairness while building helps, best without a local search temperature kept here
  public static final Settings DEFAULTS = new Settings(10, 1, 1, 0.2, 0.01, 20_000, 0, 0.25, 10, 20, 1, 0, 0, 0,
      0);

  // MAX-MIN ceiling, so one early lucky grouping can't take over
  static final double MAX_PHEROMONE = 1;
  // rounds in a row where every ant hit a dead end before giving up
  static final int MAX_EMPTY_ROUNDS = 20;
  // swaps the tabu search looks at before making the best of them
  static final int TABU_SAMPLE = 20;

  private final GreedyMatching greedy = new GreedyMatching();
  private final Settings settings;
  // the ants of a round build at the same time on different cores
  private final boolean parallel;

  public AntColonyMatching() {
    this(DEFAULTS, false);
  }

  public AntColonyMatching(Settings settings) {
    this(settings, false);
  }

  public AntColonyMatching(Settings settings, boolean parallel) {
    this.settings = settings;
    this.parallel = parallel;
  }

  @Override
  public Grouping solve(MatchingProblem problem, MatchingBudget budget, Random random) {
    // processor time only counts this thread, the other cores would work for free
    if (parallel && budget.isCpuTime()) {
      throw new IllegalStateException("parallel ants are measured on the clock, not on processor time");
    }
    double[][] pheromone = new double[problem.size()][problem.size()];
    for (double[] row : pheromone) {
      Arrays.fill(row, MAX_PHEROMONE);
    }
    Grouping best = null;
    double bestCost = Double.POSITIVE_INFINITY;
    int emptyRounds = 0;
    int rounds = 0;
    int roundsWithoutBetter = 0;

    while (!budget.isExhausted()) {
      TrackedCost champion = parallel ? parallelRound(problem, pheromone, budget, random)
          : sequentialRound(problem, pheromone, budget, random);
      if (champion == null) {
        if (++emptyRounds >= MAX_EMPTY_ROUNDS) {
          throw new IllegalStateException("the separations leave no valid grouping");
        }
        continue;
      }
      emptyRounds = 0;
      Grouping roundBest = champion.grouping();
      double roundBestCost = champion.total();
      if (roundBestCost < bestCost) {
        best = roundBest;
        bestCost = roundBestCost;
        roundsWithoutBetter = 0;
      } else {
        roundsWithoutBetter++;
      }

      boolean fromBest = ++rounds % settings.globalBestEvery() == 0;
      updatePheromone(pheromone, fromBest ? best : roundBest, fromBest ? bestCost : roundBestCost);
      if (roundsWithoutBetter >= settings.stagnationRounds()) {
        for (double[] row : pheromone) {
          Arrays.fill(row, MAX_PHEROMONE);
        }
        roundsWithoutBetter = 0;
      }
    }
    // the budget ran out before any ant finished
    return best != null ? best : greedy.solve(problem, budget, random);
  }

  // a polished grouping and how many cost calculations the polish took
  private record Polished(TrackedCost tracked, int evaluations) {
  }

  // ants build one by one and only the round's best is polished, everything charged as it happens
  private TrackedCost sequentialRound(MatchingProblem problem, double[][] pheromone, MatchingBudget budget,
      Random random) {
    Grouping roundBest = null;
    double roundBestCost = Double.POSITIVE_INFINITY;
    for (int ant = 0; ant < settings.ants() && !budget.isExhausted(); ant++) {
      int[] groupOf = build(problem, pheromone, random);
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
    return roundBest == null ? null : polish(problem, roundBest, random, budget::spend).tracked();
  }

  // every ant builds and polishes on its own core; the work is charged afterwards, in ant order
  private TrackedCost parallelRound(MatchingProblem problem, double[][] pheromone, MatchingBudget budget,
      Random random) {
    // one seed per ant drawn first, so the groups don't depend on which thread is faster
    long[] seeds = random.longs(settings.ants()).toArray();
    List<Polished> ants = IntStream.range(0, settings.ants()).parallel()
        .mapToObj(ant -> {
          Random antRandom = new Random(seeds[ant]);
          int[] groupOf = build(problem, pheromone, antRandom);
          return groupOf == null ? null
              : polish(problem, new Grouping(groupOf, problem.getGroupCount()), antRandom, () -> true);
        })
        .toList();

    Polished best = null;
    for (Polished ant : ants) {
      if (ant == null) {
        continue;
      }
      // the ant's own cost plus every swap it tried
      charge(budget, 1 + ant.evaluations());
      if (best == null || ant.tracked().total() < best.tracked().total()) {
        best = ant;
      }
    }
    return best == null ? null : best.tracked();
  }

  // work done on other cores, counted once it's finished
  private static void charge(MatchingBudget budget, int evaluations) {
    for (int i = 0; i < evaluations; i++) {
      if (!budget.spend()) {
        return;
      }
    }
  }

  // one ant: each student goes to a group picked at random, likelier where the pheromone is high and the cost low
  private int[] build(MatchingProblem problem, double[][] pheromone, Random random) {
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
        if (draft.size() >= capacity[group] || draft.conflictsWith(student)) {
          continue;
        }
        double increase = draft.costWith(student) - draft.cost();
        if (settings.fairnessWeight() > 0) {
          increase += settings.fairnessWeight() * draft.fairnessWith(student);
        }
        weights[group] = Math.pow(attraction(pheromone[student], draft.students()), settings.pheromonePower())
            * Math.pow(Math.exp(-increase), settings.heuristicPower());
        total += weights[group];
      }
      if (total == 0) {
        return null;
      }

      int chosen = pick(weights, total, random);
      // Ant Colony System: the pairs this ant just used fade a bit, so the next ants try other ones;
      // only one by one, parallel ants would all write the same pheromone at once
      if (settings.localEvaporation() > 0 && !parallel) {
        for (int member : drafts.get(chosen).students()) {
          double faded = (1 - settings.localEvaporation()) * pheromone[student][member]
              + settings.localEvaporation() * settings.minPheromone();
          pheromone[student][member] = faded;
          pheromone[member][student] = faded;
        }
      }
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

  // local search: random swaps and moves between groups, keeping the ones that lower the cost;
  // moves let the sizes change within min-max, which swaps alone never do;
  // with a temperature it sometimes keeps a worse one too, cooling to a thousandth by the last step
  private Polished polish(MatchingProblem problem, Grouping grouping, Random random, BooleanSupplier mayStep) {
    if (settings.tabuTenure() > 0) {
      return tabuPolish(problem, grouping, random, mayStep);
    }
    TrackedCost tracked = new TrackedCost(problem, grouping);
    double cost = tracked.total();
    // the grouping given isn't changed, TrackedCost works on its own copy
    Grouping best = grouping;
    double bestCost = cost;
    double temperature = settings.localSearchTemperature();
    double cooling = Math.pow(0.001, 1.0 / Math.max(1, settings.localSearchSteps()));
    int evaluations = 0;
    for (int step = 0; step < settings.localSearchSteps(); step++) {
      temperature *= cooling;
      int student = random.nextDouble() < settings.targetedShare() ? fromCostlyGroup(tracked, random)
          : random.nextInt(problem.size());
      int other = random.nextInt(problem.size());
      int from = tracked.groupOf(student);
      int to = tracked.groupOf(other);
      boolean move = random.nextDouble() < settings.moveShare();
      // a rotation: student into other's group, other into third's, third into student's
      int third = !move && random.nextDouble() < settings.rotationShare() ? random.nextInt(problem.size()) : -1;
      if (third >= 0) {
        int thirdGroup = tracked.groupOf(third);
        if (from == to || thirdGroup == from || thirdGroup == to || !tracked.canJoin(student, to, other)
            || !tracked.canJoin(other, thirdGroup, third) || !tracked.canJoin(third, from, student)) {
          continue;
        }
      } else if (from == to || (move ? !canMove(problem, tracked, student, from, to)
          : !tracked.canJoin(student, to, other) || !tracked.canJoin(other, from, student))) {
        continue;
      }
      if (!mayStep.getAsBoolean()) {
        break;
      }
      evaluations++;
      double changed;
      if (third >= 0) {
        tracked.swap(student, other);
        changed = tracked.swap(other, third);
      } else {
        changed = move ? tracked.move(student, to) : tracked.swap(student, other);
      }
      if (changed < cost
          || temperature > 0 && random.nextDouble() < Math.exp(-(changed - cost) / temperature)) {
        cost = changed;
        if (temperature > 0 && cost < bestCost) {
          best = tracked.grouping();
          bestCost = cost;
        }
      } else if (third >= 0) {
        tracked.swap(other, third);
        tracked.swap(student, other);
      } else if (move) {
        tracked.move(student, from);
      } else {
        tracked.swap(student, other);
      }
    }
    // after keeping worse swaps the end can be worse than a point on the way, so go back to the best one
    if (bestCost < tracked.total()) {
      tracked = new TrackedCost(problem, best);
    }
    return new Polished(tracked, evaluations);
  }

  // tabu search: each step makes the best of a sample of swaps even if it's worse, then the two students can't move
  // for tabuTenure steps, so it can't just undo it; a tabu swap is still allowed if it beats the best so far
  private Polished tabuPolish(MatchingProblem problem, Grouping grouping, Random random, BooleanSupplier mayStep) {
    TrackedCost tracked = new TrackedCost(problem, grouping);
    Grouping best = grouping;
    double bestCost = tracked.total();
    int[] tabuUntil = new int[problem.size()];
    int evaluations = 0;
    boolean outOfBudget = false;

    for (int step = 0; !outOfBudget && evaluations < settings.localSearchSteps() && step < settings.localSearchSteps();
        step++) {
      int chosen = -1;
      int chosenOther = -1;
      double chosenCost = Double.POSITIVE_INFINITY;
      for (int sample = 0; sample < TABU_SAMPLE; sample++) {
        int student = random.nextDouble() < settings.targetedShare() ? fromCostlyGroup(tracked, random)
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
        continue;
      }
      double cost = tracked.swap(chosen, chosenOther);
      tabuUntil[chosen] = step + settings.tabuTenure();
      tabuUntil[chosenOther] = step + settings.tabuTenure();
      if (cost < bestCost) {
        best = tracked.grouping();
        bestCost = cost;
      }
    }
    if (bestCost < tracked.total()) {
      tracked = new TrackedCost(problem, best);
    }
    return new Polished(tracked, evaluations);
  }

  // both groups stay within min-max and nobody in the new group is separated from the student
  private static boolean canMove(MatchingProblem problem, TrackedCost tracked, int student, int from, int to) {
    return tracked.size(from) - 1 >= problem.getMinSize() && tracked.size(to) + 1 <= problem.getMaxSize()
        && tracked.canJoin(student, to, -1);
  }

  // a member of a group picked with odds by its penalty, so the groups paying the most get worked on first
  private static int fromCostlyGroup(TrackedCost tracked, Random random) {
    double total = 0;
    for (int group = 0; group < tracked.groupCount(); group++) {
      total += tracked.penalty(group);
    }
    int chosen = random.nextInt(tracked.groupCount());
    if (total > 0) {
      double spin = random.nextDouble() * total;
      for (int group = 0; group < tracked.groupCount() && spin >= 0; group++) {
        spin -= tracked.penalty(group);
        chosen = group;
      }
    }
    List<Integer> members = tracked.members(chosen);
    return members.get(random.nextInt(members.size()));
  }

  // everything evaporates a bit, then the round's best ant marks the pairs it put together
  private void updatePheromone(double[][] pheromone, Grouping best, double cost) {
    double deposit = 1 / (1 + cost);
    for (int first = 0; first < pheromone.length; first++) {
      for (int second = 0; second < pheromone.length; second++) {
        double value = pheromone[first][second] * (1 - settings.evaporation());
        if (first != second && best.groupOf(first) == best.groupOf(second)) {
          value += deposit;
        }
        pheromone[first][second] = Math.clamp(value, settings.minPheromone(), MAX_PHEROMONE);
      }
    }
  }

}
