package com.studymatch.scheduling;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

// the least a person's cost can still grow: fitting their remaining slots into the slots still open to them
final class PersonBound {

  static final int INF = Integer.MAX_VALUE / 4;

  private static final int CACHE_LIMIT = 200_000;

  private final int days;
  // per day, keyed by (busy << 32 | free): the least increase for 0, 1, 2... more slots that day
  private final Map<Long, int[]> dayCache = new HashMap<>();
  private int[] best;
  private int[] next;

  PersonBound(int days, int slotsPerDay) {
    this.days = days;
    this.best = new int[days * slotsPerDay + 1];
    this.next = new int[days * slotsPerDay + 1];
  }

  // a person-day costs its days + gaps + slots, so 1 + span; the slots are a constant taken off at the end
  static int dayValue(int busy) {
    return busy == 0 ? 0 : 1 + TimetableCost.span(busy);
  }

  // least increase of the person's value to fit `remaining` slots into `free`; `day`, if >= 0, uses
  // dayBusy and dayFree instead of busy[day] and free[day]
  int extra(int[] busy, int[] free, int remaining, int day, int dayBusy, int dayFree) {
    if (remaining <= 0) {
      return 0;
    }
    Arrays.fill(best, 0, remaining + 1, INF);
    best[0] = 0;
    int reached = 0;
    for (int d = 0; d < days; d++) {
      int b = d == day ? dayBusy : busy[d];
      int f = (d == day ? dayFree : free[d]) & ~b;
      if (f == 0) {
        continue;
      }
      int[] inc = increases(b, f);
      int top = Math.min(remaining, reached + inc.length - 1);
      System.arraycopy(best, 0, next, 0, reached + 1);
      Arrays.fill(next, reached + 1, top + 1, INF);
      for (int have = 0; have <= reached; have++) {
        int base = best[have];
        if (base == INF) {
          continue;
        }
        int limit = Math.min(inc.length - 1, remaining - have);
        for (int j = 1; j <= limit; j++) {
          int v = base + inc[j];
          if (v < next[have + j]) {
            next[have + j] = v;
          }
        }
      }
      int[] swap = best;
      best = next;
      next = swap;
      reached = top;
      if (reached == remaining && best[remaining] == 0) {
        break;
      }
    }
    // not enough open slots left: no timetable down this branch
    return reached < remaining ? INF : best[remaining];
  }

  // inc[j]: least increase of 1 + span when j of the free slots get a class, with `busy` already there
  int[] increases(int busy, int free) {
    long key = (long) busy << 32 | (free & 0xffffffffL);
    int[] inc = dayCache.get(key);
    if (inc == null) {
      if (dayCache.size() >= CACHE_LIMIT) {
        dayCache.clear();
      }
      inc = computeIncreases(busy, free);
      dayCache.put(key, inc);
    }
    return inc;
  }

  static int[] computeIncreases(int busy, int free) {
    int count = Integer.bitCount(free);
    int[] inc = new int[count + 1];
    int[] slots = new int[count];
    for (int i = 0, f = free; f != 0; f &= f - 1) {
      slots[i++] = Integer.numberOfTrailingZeros(f);
    }
    if (busy == 0) {
      // the tightest window holding j free slots, plus one for the new day
      for (int j = 1; j <= count; j++) {
        int width = Integer.MAX_VALUE;
        for (int i = 0; i + j - 1 < count; i++) {
          width = Math.min(width, slots[i + j - 1] - slots[i] + 1);
        }
        inc[j] = 1 + width;
      }
      return inc;
    }
    int low = Integer.numberOfTrailingZeros(busy);
    int high = Integer.SIZE - 1 - Integer.numberOfLeadingZeros(busy);
    int inside = 0;
    int leftCount = 0;
    for (int s : slots) {
      if (s < low) {
        leftCount++;
      } else if (s <= high) {
        inside++;
      }
    }
    // left[x]: how far the day stretches to take the x nearest free slots before it, right[y] the same after
    int rightCount = count - inside - leftCount;
    int[] left = new int[leftCount + 1];
    for (int x = 1; x <= leftCount; x++) {
      left[x] = low - slots[leftCount - x];
    }
    int[] right = new int[rightCount + 1];
    for (int y = 1; y <= rightCount; y++) {
      right[y] = slots[leftCount + inside + y - 1] - high;
    }
    for (int j = 1; j <= count; j++) {
      int need = j - inside;
      if (need <= 0) {
        continue;
      }
      int least = Integer.MAX_VALUE;
      for (int x = Math.max(0, need - rightCount); x <= Math.min(need, leftCount); x++) {
        least = Math.min(least, left[x] + right[need - x]);
      }
      inc[j] = least;
    }
    return inc;
  }

}
