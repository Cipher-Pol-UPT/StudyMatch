package com.studymatch.models;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.enums.HomeCard;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

class HomeLayoutTest {

  private Student ana;
  private HomeLayout layout;

  @BeforeEach
  void setUp() {
    ana = ModelTestData.student("Ana");
    layout = new HomeLayout(ana);
  }

  @Test
  @DisplayName("A new layout has every card in the default order, all showing")
  void defaults() {
    // Act
    List<HomeCard> cards = layout.getCards();

    // Assert
    assertSame(ana, layout.getUser());
    assertEquals(Arrays.asList(HomeCard.values()), cards);
    assertTrue(cards.stream().allMatch(layout::isVisible));
  }

  @Test
  @DisplayName("Every card in a new order keeps that order")
  void wholeOrder() {
    // Arrange
    List<HomeCard> reversed = Arrays.asList(HomeCard.values()).reversed();

    // Act
    layout.arrange(reversed, Set.of());

    // Assert
    assertEquals(reversed, layout.getCards());
  }

  @Test
  @DisplayName("Cards left out, like one added later, go at the end in the default order and show")
  void missingAtTheEnd() {
    // Act
    layout.arrange(List.of(HomeCard.STICKY_NOTES, HomeCard.WEEK), Set.of());

    // Assert
    assertEquals(List.of(HomeCard.STICKY_NOTES, HomeCard.WEEK, HomeCard.STUDENT_PASS, HomeCard.GETTING_STARTED,
        HomeCard.NEXT_ACHIEVEMENT, HomeCard.TUTORING, HomeCard.QUICK_ACTIONS), layout.getCards());
    assertTrue(layout.isVisible(HomeCard.STUDENT_PASS));
  }

  @Test
  @DisplayName("Hidden cards keep their place and stop showing")
  void hidden() {
    // Act
    layout.arrange(List.of(HomeCard.WEEK, HomeCard.TUTORING), Set.of(HomeCard.TUTORING));

    // Assert
    assertEquals(List.of(HomeCard.WEEK, HomeCard.TUTORING), layout.getCards().subList(0, 2));
    assertFalse(layout.isVisible(HomeCard.TUTORING));
    assertTrue(layout.isVisible(HomeCard.WEEK));
  }

  @Test
  @DisplayName("Saving again replaces the order and the hidden cards")
  void replaces() {
    // Arrange
    layout.arrange(List.of(HomeCard.WEEK), Set.of(HomeCard.WEEK));

    // Act
    layout.arrange(List.of(HomeCard.TUTORING), Set.of());

    // Assert
    assertEquals(HomeCard.TUTORING, layout.getCards().getFirst());
    assertTrue(layout.isVisible(HomeCard.WEEK));
  }

  @Test
  @DisplayName("The same card twice is HOME_CARD_REPEATED and the layout stays as it was")
  void repeated() {
    // Arrange
    layout.arrange(List.of(HomeCard.WEEK), Set.of());

    // Act
    StudyMatchException error = assertThrows(StudyMatchException.class,
        () -> layout.arrange(List.of(HomeCard.TUTORING, HomeCard.TUTORING), Set.of()));

    // Assert
    assertEquals(ErrorCode.HOME_CARD_REPEATED, error.getCode());
    assertEquals(HomeCard.WEEK, layout.getCards().getFirst());
  }

}
