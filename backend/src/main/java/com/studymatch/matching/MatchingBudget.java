package com.studymatch.matching;

import java.time.Duration;

// how long an algorithm may search: a number of cost calculations (repeatable, for tests) or a time limit
public final class MatchingBudget {

  private final long maxEvaluations;
  private final long limitNanos;
  private final long startNanos;
  private long used;

  private MatchingBudget(long maxEvaluations, long limitNanos) {
    this.maxEvaluations = maxEvaluations;
    this.limitNanos = limitNanos;
    this.startNanos = System.nanoTime();
  }

  public static MatchingBudget evaluations(long maxEvaluations) {
    return new MatchingBudget(maxEvaluations, Long.MAX_VALUE);
  }

  // the same seed can give different groups, it depends on how fast the machine is
  public static MatchingBudget time(Duration limit) {
    return new MatchingBudget(Long.MAX_VALUE, limit.toNanos());
  }

  // call before each cost calculation; false once there's nothing left
  public boolean spend() {
    if (isExhausted()) {
      return false;
    }
    used++;
    return true;
  }

  public boolean isExhausted() {
    return used >= maxEvaluations || System.nanoTime() - startNanos >= limitNanos;
  }

  public long getUsed() {
    return used;
  }

  // 0 at the start, 1 at the end, by count or by time, whichever is further along
  public double progress() {
    double byCount = (double) used / maxEvaluations;
    double byTime = (double) (System.nanoTime() - startNanos) / limitNanos;
    return Math.min(1, Math.max(byCount, byTime));
  }

}
