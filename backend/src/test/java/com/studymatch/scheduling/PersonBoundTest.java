package com.studymatch.scheduling;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Arrays;
import java.util.Random;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class PersonBoundTest {

  private static final int SLOTS = 8;
  private static final int DAYS = 2;

  // the least increase for every count, by trying every subset of the free slots
  private static int[] bruteIncreases(int busy, int free) {
    int[] inc = new int[Integer.bitCount(free) + 1];
    Arrays.fill(inc, Integer.MAX_VALUE);
    for (int s = free;; s = (s - 1) & free) {
      int j = Integer.bitCount(s);
      inc[j] = Math.min(inc[j], PersonBound.dayValue(busy | s) - PersonBound.dayValue(busy));
      if (s == 0) {
        break;
      }
    }
    return inc;
  }

  // the least increase over both days, by trying every way to pick `remaining` free slots
  private static int bruteExtra(int[] busy, int[] free, int remaining) {
    int best = PersonBound.INF;
    int bits = DAYS * SLOTS;
    for (int s = 0; s < 1 << bits; s++) {
      if (Integer.bitCount(s) != remaining) {
        continue;
      }
      int cost = 0;
      boolean ok = true;
      for (int d = 0; d < DAYS && ok; d++) {
        int pick = s >> (d * SLOTS) & ((1 << SLOTS) - 1);
        ok = (pick & ~(free[d] & ~busy[d])) == 0;
        cost += PersonBound.dayValue(busy[d] | pick) - PersonBound.dayValue(busy[d]);
      }
      if (ok) {
        best = Math.min(best, cost);
      }
    }
    return best;
  }

  @Test
  @DisplayName("A day's increases match trying every subset, with and without classes already there")
  void increasesMatchBruteForce() {
    // Arrange
    Random random = new Random(1);
    for (int i = 0; i < 500; i++) {
      int busy = random.nextInt(4) == 0 ? 0 : random.nextInt(1 << SLOTS) & random.nextInt(1 << SLOTS);
      int free = random.nextInt(1 << SLOTS) & ~busy;

      // Act + Assert
      assertArrayEquals(bruteIncreases(busy, free), PersonBound.computeIncreases(busy, free),
          "busy " + Integer.toBinaryString(busy) + ", free " + Integer.toBinaryString(free));
    }
  }

  @Test
  @DisplayName("The bound over the days matches trying every choice of slots, and is infinite when they don't fit")
  void extraMatchesBruteForce() {
    // Arrange: one bound reused for every case, so leftovers from a previous call would show
    PersonBound bound = new PersonBound(DAYS, SLOTS);
    Random random = new Random(2);
    for (int i = 0; i < 300; i++) {
      int[] busy = new int[DAYS];
      int[] free = new int[DAYS];
      for (int d = 0; d < DAYS; d++) {
        busy[d] = random.nextInt(3) == 0 ? 0 : random.nextInt(1 << SLOTS) & random.nextInt(1 << SLOTS);
        free[d] = random.nextInt(1 << SLOTS) & ~busy[d];
      }
      int remaining = 1 + random.nextInt(8);

      // Act + Assert
      assertEquals(bruteExtra(busy, free, remaining), bound.extra(busy, free, remaining, -1, 0, 0));
    }
  }

  @Test
  @DisplayName("Overriding one day gives the same bound as changing that day's masks")
  void overrideOneDay() {
    // Arrange
    PersonBound bound = new PersonBound(DAYS, SLOTS);
    int[] busy = { 0b1, 0 };
    int[] free = { 0b1110, 0b1111 };

    // Act
    int overridden = bound.extra(busy, free, 3, 0, 0b11, 0b1100);
    int changed = bound.extra(new int[] { 0b11, 0 }, new int[] { 0b1100, 0b1111 }, 3, -1, 0, 0);

    // Assert
    assertEquals(changed, overridden);
  }

  @Test
  @DisplayName("Nothing left to place costs nothing")
  void nothingRemaining() {
    // Act + Assert
    assertEquals(0, new PersonBound(DAYS, SLOTS).extra(new int[DAYS], new int[DAYS], 0, -1, 0, 0));
  }

  @Test
  @DisplayName("A day with classes costs one plus its span, an empty day nothing")
  void dayValue() {
    // Act + Assert
    assertEquals(0, PersonBound.dayValue(0));
    assertEquals(2, PersonBound.dayValue(0b1));
    assertEquals(4, PersonBound.dayValue(0b101));
  }

}
