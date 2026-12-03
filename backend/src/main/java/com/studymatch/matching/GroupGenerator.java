package com.studymatch.matching;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.function.Supplier;
import java.util.stream.IntStream;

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
  private final int cores;

  public GroupGenerator(Supplier<MatchingAlgorithm> algorithm, Search search) {
    this(algorithm, search, Runtime.getRuntime().availableProcessors());
  }

  GroupGenerator(Supplier<MatchingAlgorithm> algorithm, Search search, int cores) {
    this.algorithm = algorithm;
    this.search = search;
    this.cores = cores;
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
    // half the cores, so other requests still get the rest; the ones the pools leave free become more colonies on
    // the same pool
    long searching = problems.stream().filter(problem -> problem.getGroupCount() >= 2).count();
    int copies = (int) Math.max(1, cores / 2 / Math.max(1, searching));
    // seeds drawn first, so the groups don't depend on which pool finishes first
    long[] seeds = random.longs(problems.size()).toArray();
    List<Grouping> groupings = IntStream.range(0, problems.size()).parallel()
        .mapToObj(index -> search(problems.get(index), copies, new Random(seeds[index])))
        .toList();

    List<List<Integer>> groups = new ArrayList<>();
    for (int index = 0; index < pools.size(); index++) {
      List<Integer> pool = pools.get(index);
      Grouping grouping = groupings.get(index);
      for (int group = 0; group < grouping.groupCount(); group++) {
        groups.add(grouping.members(group).stream().map(pool::get).toList());
      }
    }
    return groups;
  }

  // several colonies on the pool at once, each with the whole budget, and the best grouping wins; a pool of one group
  // has nothing to search, the algorithm hands it back straight away
  private Grouping search(MatchingProblem problem, int copies, Random random) {
    long calculations = search.calculations(problem.size());
    if (copies == 1 || problem.getGroupCount() < 2) {
      return algorithm.get().solve(problem, MatchingBudget.evaluations(calculations, search.limit()), random);
    }
    // the budget is split evenly between the copies
    return new ParallelRestarts(algorithm, copies)
        .solve(problem, MatchingBudget.evaluations(copies * calculations, search.limit()), random);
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

  // the pools run side by side, so the longest one; with more pools than cores they wait their turn
  private Duration sideBySide(List<Duration> searches) {
    Duration longest = Duration.ZERO;
    Duration total = Duration.ZERO;
    for (Duration time : searches) {
      longest = time.compareTo(longest) > 0 ? time : longest;
      total = total.plus(time);
    }
    if (searches.size() <= cores) {
      return longest;
    }
    Duration queued = total.dividedBy(cores);
    return queued.compareTo(longest) > 0 ? queued : longest;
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
