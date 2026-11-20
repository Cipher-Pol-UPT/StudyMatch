package com.studymatch.matching;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MatchingBudgetTest {

  @Test
  @DisplayName("A count budget allows exactly that many calculations")
  void countBudgetStopsAtTheLimit() {
    // Arrange
    MatchingBudget budget = MatchingBudget.evaluations(3);

    // Act
    for (int i = 0; i < 3; i++) {
      assertTrue(budget.spend());
    }

    // Assert
    assertFalse(budget.spend());
    assertTrue(budget.isExhausted());
    assertEquals(3, budget.getUsed());
  }

  @Test
  @DisplayName("Halfway through a count budget the progress is 0.5")
  void progressHalfway() {
    // Arrange
    MatchingBudget budget = MatchingBudget.evaluations(4);

    // Act
    budget.spend();
    budget.spend();

    // Assert
    assertEquals(0.5, budget.progress(), 1e-9);
  }

  @Test
  @DisplayName("A time budget of zero is used up straight away")
  void zeroTimeBudget() {
    // Arrange
    MatchingBudget budget = MatchingBudget.time(Duration.ZERO);

    // Act + Assert
    assertFalse(budget.spend());
    assertEquals(1, budget.progress(), 1e-9);
  }

}
