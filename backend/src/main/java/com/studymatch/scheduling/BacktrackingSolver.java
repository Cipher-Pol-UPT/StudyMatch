package com.studymatch.scheduling;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Random;

// plain backtracking, fewest options first: any valid timetable, no penalty; the fallback and the baseline
public final class BacktrackingSolver implements TimetableSolver {

  private static final class Stop extends RuntimeException {

    Stop() {
      super(null, null, false, false);
    }

  }

  @Override
  public Optional<Timetable> solve(TimetableProblem problem, TimetableBudget budget, Random random) {
    return new Search(problem, budget).run();
  }

  private static final class Search {

    private final TimetableProblem problem;
    private final TimetableBudget budget;
    private final int n;
    private final int k;
    // values[c]: every (room, start) the course could take on its own, as room * slots + start
    private final int[][] values;
    private final int[][] roomBusy;
    private final int[][] personBusy;
    private final int[] room;
    private final int[] start;

    Search(TimetableProblem problem, TimetableBudget budget) {
      this.problem = problem;
      this.budget = budget;
      this.n = problem.courseCount();
      this.k = problem.slotsPerDay();
      this.values = new int[n][];
      for (int c = 0; c < n; c++) {
        List<Integer> list = new ArrayList<>();
        for (int r = 0; r < problem.roomCount(); r++) {
          if (!problem.roomFits(c, r)) {
            continue;
          }
          for (int d = 0; d < problem.days(); d++) {
            int starts = problem.legalStarts(c, d);
            for (int s = 0; s < k; s++) {
              if ((starts >> s & 1) != 0) {
                list.add(r * problem.slots() + d * k + s);
              }
            }
          }
        }
        values[c] = list.stream().mapToInt(Integer::intValue).toArray();
      }
      this.roomBusy = new int[problem.roomCount()][problem.days()];
      this.personBusy = new int[problem.personCount()][problem.days()];
      this.room = new int[n];
      this.start = new int[n];
      Arrays.fill(room, -1);
    }

    Optional<Timetable> run() {
      for (int[] v : values) {
        if (v.length == 0) {
          return Optional.empty();
        }
      }
      try {
        return search(0) ? Optional.of(new Timetable(room, start)) : Optional.empty();
      } catch (Stop stop) {
        return Optional.empty();
      }
    }

    private boolean free(int c, int value) {
      int r = value / problem.slots();
      int g = value % problem.slots();
      int d = g / k;
      int b = problem.block(c, g % k);
      if ((roomBusy[r][d] & b) != 0) {
        return false;
      }
      for (int p : problem.peopleOf(c)) {
        if ((personBusy[p][d] & b) != 0) {
          return false;
        }
      }
      return true;
    }

    private void toggle(int c, int value) {
      int r = value / problem.slots();
      int g = value % problem.slots();
      int d = g / k;
      int b = problem.block(c, g % k);
      roomBusy[r][d] ^= b;
      for (int p : problem.peopleOf(c)) {
        personBusy[p][d] ^= b;
      }
    }

    private boolean search(int placed) {
      if ((budget.spend() & 255) == 0 && budget.isExhausted()) {
        throw new Stop();
      }
      if (placed == n) {
        return true;
      }
      int pick = -1;
      int pickCount = Integer.MAX_VALUE;
      for (int c = 0; c < n; c++) {
        if (room[c] >= 0) {
          continue;
        }
        int count = 0;
        for (int value : values[c]) {
          if (free(c, value)) {
            count++;
          }
        }
        if (count < pickCount) {
          pick = c;
          pickCount = count;
          if (count == 0) {
            return false;
          }
        }
      }
      for (int value : values[pick]) {
        if (!free(pick, value)) {
          continue;
        }
        toggle(pick, value);
        room[pick] = value / problem.slots();
        start[pick] = value % problem.slots();
        if (search(placed + 1)) {
          return true;
        }
        room[pick] = -1;
        toggle(pick, value);
      }
      return false;
    }

  }

}
