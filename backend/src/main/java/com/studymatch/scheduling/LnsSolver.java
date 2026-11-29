package com.studymatch.scheduling;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Random;

// branch and bound, then large neighbourhood search that re-solves a few courses at a time with it
public final class LnsSolver implements TimetableSolver {

  // searchShare: budget for the first complete search; repairNodes: node cap per repair;
  // startFree/minFree: courses freed per repair; personShare/dayShare: how often a repair frees one
  // person's courses or two days' (the rest are random); proofStart/proofLength/proofStall: when the
  // bounded complete search runs and for how long; lateAcceptance: 0 keeps only repairs that aren't worse,
  // L > 0 also takes one no worse than the timetable of L repairs ago (late acceptance hill climbing)
  public record Settings(double searchShare, int repairNodes, int startFree, int minFree, double personShare,
      double dayShare, double proofStart, double proofLength, int proofStall, int lateAcceptance) {
  }

  // the Python solver's values, plus late acceptance over 50 repairs (tuned, see docs/scheduling.md)
  public static final Settings DEFAULTS = new Settings(0.05, 50, 6, 4, 0.4, 0.3, 0.25, 0.30, 500, 50);

  // the Python solver's values, for the comparison
  public static final Settings PYTHON = new Settings(0.05, 50, 6, 4, 0.4, 0.3, 0.25, 0.30, 500, 0);

  private static final int FALLBACK_NODES = 100_000;
  // the first restart's node cap
  private static final long RESTART_NODES = 10_000;

  private final Settings settings;

  public LnsSolver() {
    this(DEFAULTS);
  }

  public LnsSolver(Settings settings) {
    this.settings = settings;
  }

  @Override
  public Optional<Timetable> solve(TimetableProblem problem, TimetableBudget budget, Random random) {
    int n = problem.courseCount();
    if (n == 0) {
      return Optional.of(new Timetable(new int[0], new int[0]));
    }
    BranchAndBound search = new BranchAndBound(problem, budget, random);
    if (search.impossible()) {
      return Optional.empty();
    }
    int[] all = new int[n];
    Arrays.setAll(all, c -> c);

    // 1. the complete search, for a short share; if it finishes, the answer is optimal
    boolean proven = search.search(all, BranchAndBound.INF, Long.MAX_VALUE, settings.searchShare(), false);
    int[] currentStarts;
    int[] currentRooms;
    int current;
    if (search.hasSolution()) {
      currentStarts = search.bestStarts();
      currentRooms = search.bestRooms();
      current = search.best();
    } else if (proven) {
      return Optional.empty();
    } else {
      // nothing yet: restart with random ties and a node cap that doubles each time, so one bad early
      // choice can't trap the search for the whole budget; the LNS improves what it finds
      long cap = RESTART_NODES;
      while (!search.hasSolution() && !budget.isExhausted()) {
        search.reset();
        if (search.search(all, BranchAndBound.INF, cap, 1, true) && !search.hasSolution()) {
          return Optional.empty();
        }
        cap *= 2;
      }
      if (!search.hasSolution()) {
        return Optional.empty();
      }
      currentStarts = search.bestStarts();
      currentRooms = search.bestRooms();
      current = search.best();
    }
    int[] bestStarts = currentStarts;
    int[] bestRooms = currentRooms;
    int best = current;

    // 2. large neighbourhood search, with the bounded complete search once on the side
    if (!proven) {
      int[][] coursesOf = new int[problem.personCount()][];
      List<Integer> people = new ArrayList<>();
      for (int p = 0; p < problem.personCount(); p++) {
        coursesOf[p] = search.coursesOf(p);
        if (coursesOf[p].length > 0) {
          people.add(p);
        }
      }
      int size = Math.min(n, settings.startFree());
      int stall = 0;
      boolean proofLeft = true;
      boolean[] freed = new boolean[n];
      int[] history = new int[Math.max(1, settings.lateAcceptance())];
      Arrays.fill(history, current);
      long iteration = 0;
      while (!budget.isExhausted() && best > search.rootBound()) {
        double used = budget.used();
        if (proofLeft && (used >= settings.proofStart() || stall >= settings.proofStall())) {
          proofLeft = false;
          search.reset();
          boolean done = search.search(all, best, Long.MAX_VALUE, Math.min(1, used + settings.proofLength()), false);
          if (search.foundNew() && search.best() < best) {
            best = current = search.best();
            bestStarts = currentStarts = search.bestStarts();
            bestRooms = currentRooms = search.bestRooms();
          }
          if (done) {
            break;
          }
          continue;
        }

        Arrays.fill(freed, false);
        int count = 0;
        double r = random.nextDouble();
        if (r < settings.personShare()) {
          for (int c : coursesOf[people.get(random.nextInt(people.size()))]) {
            count += freed[c] ? 0 : 1;
            freed[c] = true;
          }
        } else if (r < settings.personShare() + settings.dayShare() && problem.days() > 1) {
          int d1 = random.nextInt(problem.days());
          int d2 = (d1 + 1 + random.nextInt(problem.days() - 1)) % problem.days();
          List<Integer> onDays = new ArrayList<>();
          for (int c = 0; c < n; c++) {
            int d = search.dayOf(currentStarts[c]);
            if (d == d1 || d == d2) {
              onDays.add(c);
            }
          }
          Collections.shuffle(onDays, random);
          for (int c : onDays.subList(0, Math.min(onDays.size(), size + 2))) {
            freed[c] = true;
            count++;
          }
        }
        while (count < size) {
          int c = random.nextInt(n);
          if (!freed[c]) {
            freed[c] = true;
            count++;
          }
        }

        search.reset();
        int[] open = new int[count];
        for (int c = 0, i = 0; c < n; c++) {
          if (freed[c]) {
            open[i++] = c;
          } else {
            search.apply(c, currentStarts[c], currentRooms[c]);
          }
        }
        // late acceptance: also take a timetable no worse than the one of L repairs ago
        int slot = (int) (iteration++ % history.length);
        int limit = settings.lateAcceptance() > 0 ? Math.max(current, history[slot]) : current;
        boolean finished = search.search(open, limit + 1, settings.repairNodes(), 1, true);
        stall++;
        if (search.foundNew()) {
          int[] starts = search.bestStarts();
          if (search.best() < current || !Arrays.equals(starts, currentStarts)) {
            currentStarts = starts;
            currentRooms = search.bestRooms();
            current = search.best();
            if (current < best) {
              best = current;
              bestStarts = currentStarts;
              bestRooms = currentRooms;
              stall = 0;
            }
          }
        }
        history[slot] = current;
        // everything was free and the search ran to the end: nothing better exists
        if (finished && count == n) {
          break;
        }
        if (finished && size < n) {
          size++;
        } else if (!finished && size > settings.minFree()) {
          size--;
        }
      }
    }

    // 3. never hand out a timetable that breaks a rule
    Timetable answer = new Timetable(bestRooms, bestStarts);
    return TimetableCost.isValid(problem, answer) ? Optional.of(answer) : fallback(problem, random);
  }

  private static Optional<Timetable> fallback(TimetableProblem problem, Random random) {
    return new BacktrackingSolver().solve(problem, TimetableBudget.nodes(FALLBACK_NODES), random);
  }

}
