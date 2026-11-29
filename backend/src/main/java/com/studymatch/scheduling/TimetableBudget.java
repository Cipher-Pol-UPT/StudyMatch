package com.studymatch.scheduling;

import java.time.Duration;

// how long the solver may search: a time limit, or a number of search nodes (repeatable, for tests)
public final class TimetableBudget {

  private final long maxNodes;
  private final long limitNanos;
  private final long startNanos;
  private long nodes;

  private TimetableBudget(long maxNodes, long limitNanos) {
    this.maxNodes = maxNodes;
    this.limitNanos = limitNanos;
    this.startNanos = System.nanoTime();
  }

  public static TimetableBudget nodes(long maxNodes) {
    return new TimetableBudget(maxNodes, Long.MAX_VALUE);
  }

  public static TimetableBudget time(Duration limit) {
    return new TimetableBudget(Long.MAX_VALUE, limit.toNanos());
  }

  // one search node; the search reads the clock only every 256 of them, it would cost more than the node
  long spend() {
    return ++nodes;
  }

  public long nodes() {
    return nodes;
  }

  public boolean isExhausted() {
    return used() >= 1;
  }

  // the share of the budget used so far, from 0 to 1
  public double used() {
    if (maxNodes != Long.MAX_VALUE) {
      return Math.min(1, (double) nodes / maxNodes);
    }
    return Math.min(1, (double) (System.nanoTime() - startNanos) / limitNanos);
  }

}
