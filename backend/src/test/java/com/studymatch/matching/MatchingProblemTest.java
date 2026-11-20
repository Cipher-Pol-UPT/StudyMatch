package com.studymatch.matching;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.studymatch.matching.MatchingProblem.Member;

class MatchingProblemTest {

  @ParameterizedTest(name = "{0} students at {1}/{2}/{3} make {4} groups")
  @CsvSource({
      "12, 3, 4, 5, 3", // all at the optimal size
      "10, 3, 4, 5, 3", // 4+3+3 beats 5+5, one group at the optimal size
      "9, 3, 4, 5, 2", // 5+4
      "8, 4, 5, 6, 2", // exactly groups * min
      "15, 3, 3, 3, 5", // fixed size
      "4, 4, 4, 4, 1" // one group, exactly the size
  })
  @DisplayName("The group count keeps the most groups at the optimal size")
  void groupCountPrefersOptimalSize(int students, int min, int optimal, int max, int expected) {
    // Act
    int groups = MatchingProblem.groupCount(students, min, optimal, max);

    // Assert
    assertEquals(expected, groups);
  }

  @ParameterizedTest(name = "{0} students at {1}/{2}/{3} can't be split")
  @CsvSource({
      "3, 4, 4, 5", // fewer than the minimum
      "7, 4, 4, 4", // between one and two full groups
      "0, 2, 3, 4" // nobody
  })
  @DisplayName("Without a valid split the group count is -1")
  void noValidSplit(int students, int min, int optimal, int max) {
    // Act
    int groups = MatchingProblem.groupCount(students, min, optimal, max);

    // Assert
    assertEquals(-1, groups);
  }

  @Test
  @DisplayName("A pool that can't be split is refused")
  void poolWithoutValidSplitIsRefused() {
    // Arrange
    Member member = new Member(new double[MatchingProblem.TRAITS], Double.NaN, 1, 0);
    List<Member> members = Collections.nCopies(3, member);

    // Act + Assert
    assertThrows(IllegalArgumentException.class, () -> new MatchingProblem(members, List.of(), 4, 4, 5));
  }

}
