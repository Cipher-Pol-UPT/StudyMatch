package com.studymatch.matching;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ForkJoinPool;
import java.util.function.Supplier;

import com.studymatch.matching.MatchingProblem.Member;

// one assignment's groups: ranks the edition, splits it into pools and searches the pools side by side
public final class GroupGenerator {

  // how hard a pool is searched: effort cost calculations per student squared (a pool twice as big needs about four
  // times the search), never longer than limit on the clock. Rate is about how many calculations a core does in a
  // second, for the estimate only
  public record Search(long effort, Duration limit, double rate) {

    long calculations(int students) {
      return effort * students * students;
    }

  }

  private final Supplier<MatchingAlgorithm> algorithm;
  private final Search search;
  // every colony of every pool runs on these threads, half the cores, so other requests still get the rest
  private final ForkJoinPool workers;

  public GroupGenerator(Supplier<MatchingAlgorithm> algorithm, Search search) {
    this(algorithm, search, Runtime.getRuntime().availableProcessors());
  }

  GroupGenerator(Supplier<MatchingAlgorithm> algorithm, Search search, int cores) {
    this.algorithm = algorithm;
    this.search = search;
    this.workers = new ForkJoinPool(Math.max(1, cores / 2));
  }

  // the groups as positions in the candidate list; separations are pairs of positions too
  public List<List<Integer>> generate(List<Candidate> candidates, List<int[]> separations, int minSize,
      int optimalSize, int maxSize, boolean sameClass, Random random) {
    List<Member> members = EditionScores.members(candidates);
    List<List<Integer>> pools = PoolPlanner.plan(candidates, minSize, optimalSize, maxSize, sameClass);
    List<MatchingProblem> problems = pools.stream()
        .map(pool -> new MatchingProblem(pool.stream().map(members::get).toList(),
            separationsWithin(pool, separations), minSize, optimalSize, maxSize))
        .toList();
    List<Colony> colonies = colonies(problems, random);
    List<Grouping> found = workers.submit(() -> colonies.parallelStream()
        .map(colony -> algorithm.get().solve(problems.get(colony.pool()), colony.budget(), new Random(colony.seed())))
        .toList()).join();

    // each pool keeps its cheapest grouping, the first colony's on a tie
    Grouping[] best = new Grouping[problems.size()];
    double[] bestCost = new double[problems.size()];
    Arrays.fill(bestCost, Double.POSITIVE_INFINITY);
    for (int index = 0; index < colonies.size(); index++) {
      int pool = colonies.get(index).pool();
      double cost = MatchingCost.cost(problems.get(pool), found.get(index));
      if (cost < bestCost[pool]) {
        best[pool] = found.get(index);
        bestCost[pool] = cost;
      }
    }

    List<List<Integer>> groups = new ArrayList<>();
    for (int index = 0; index < pools.size(); index++) {
      List<Integer> pool = pools.get(index);
      for (int group = 0; group < best[index].groupCount(); group++) {
        groups.add(best[index].members(group).stream().map(pool::get).toList());
      }
    }
    return groups;
  }

  // one search of one pool, with its own seed and budget
  private record Colony(int pool, long seed, MatchingBudget budget) {
  }

  // threads the pools leave free become more colonies on the same pool, each with the pool's whole budget; a pool of
  // one group has nothing to search and gets one. Seeds and budgets are made here, so the groups don't depend on
  // which colony finishes first and the clock limit counts from now for all of them, even one waiting for a thread
  private List<Colony> colonies(List<MatchingProblem> problems, Random random) {
    long searching = problems.stream().filter(problem -> problem.getGroupCount() >= 2).count();
    int copies = (int) Math.max(1, workers.getParallelism() / Math.max(1, searching));
    List<Colony> colonies = new ArrayList<>();
    for (int pool = 0; pool < problems.size(); pool++) {
      MatchingProblem problem = problems.get(pool);
      int count = problem.getGroupCount() >= 2 ? copies : 1;
      for (int copy = 0; copy < count; copy++) {
        colonies.add(new Colony(pool, random.nextLong(),
            MatchingBudget.evaluations(search.calculations(problem.size()), search.limit())));
      }
    }
    return colonies;
  }

  // what generate will do, estimated before running it from the size of each class it keeps apart (one size when
  // classes mix), so nobody's evidence is loaded. Generate can split a class further by attendance tier, so the
  // groups can be off by one and the search is the most it takes: smaller pools search less.
  // No groups and no search when a class can't be split; generating says why
  public Plan estimate(List<Integer> classSizes, int minSize, int optimalSize, int maxSize) {
    int groups = 0;
    List<Duration> searches = new ArrayList<>();
    for (int size : classSizes) {
      int count = MatchingProblem.groupCount(size, minSize, optimalSize, maxSize);
      if (count < 1) {
        return new Plan(0, Duration.ZERO);
      }
      groups += count;
      // a class of one group has nothing to search
      if (count >= 2) {
        searches.add(searchTime(size));
      }
    }
    return new Plan(groups, sideBySide(searches));
  }

  public record Plan(int groups, Duration search) {
  }

  // one pool's search on the clock: its calculations at the rate, at most the limit
  private Duration searchTime(int students) {
    Duration time = Duration.ofNanos(Math.round(search.calculations(students) / search.rate() * 1e9));
    return time.compareTo(search.limit()) < 0 ? time : search.limit();
  }

  // the pools run side by side, so the longest one; with more pools than threads they wait their turn, and the
  // clock limit counts from the start for all of them
  private Duration sideBySide(List<Duration> searches) {
    Duration longest = Duration.ZERO;
    Duration total = Duration.ZERO;
    for (Duration time : searches) {
      longest = time.compareTo(longest) > 0 ? time : longest;
      total = total.plus(time);
    }
    Duration queued = total.dividedBy(workers.getParallelism());
    Duration wall = queued.compareTo(longest) > 0 ? queued : longest;
    return wall.compareTo(search.limit()) < 0 ? wall : search.limit();
  }

  // the pairs with both students in the pool, as positions in the pool
  private static List<int[]> separationsWithin(List<Integer> pool, List<int[]> separations) {
    Map<Integer, Integer> position = new HashMap<>();
    for (int i = 0; i < pool.size(); i++) {
      position.put(pool.get(i), i);
    }
    return separations.stream()
        .filter(pair -> position.containsKey(pair[0]) && position.containsKey(pair[1]))
        .map(pair -> new int[] { position.get(pair[0]), position.get(pair[1]) })
        .toList();
  }

}
