package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.test.util.ReflectionTestUtils;

import com.studymatch.dtos.HomeCardDTO;
import com.studymatch.dtos.HomeLayoutDTO;
import com.studymatch.enums.HomeCard;
import com.studymatch.models.HomeLayout;
import com.studymatch.models.ModelTestData;
import com.studymatch.models.Student;
import com.studymatch.repositories.HomeLayoutRepository;

class HomeLayoutServiceTest {

  private static final Long ANA = 1001L;

  private HomeLayoutRepository homeLayoutRepository;
  private HomeLayoutService homeLayoutService;
  private Student ana;

  @BeforeEach
  void setUp() {
    homeLayoutRepository = mock(HomeLayoutRepository.class);
    homeLayoutService = new HomeLayoutService(homeLayoutRepository);
    ana = ModelTestData.student("Ana");
    ReflectionTestUtils.setField(ana, "number", ANA);
  }

  @Test
  @DisplayName("A student who never saved one gets every card in the default order, all showing")
  void defaults() {
    // Arrange
    when(homeLayoutRepository.findByUserNumber(ANA)).thenReturn(Optional.empty());

    // Act
    HomeLayoutDTO layout = homeLayoutService.getLayout(ana);

    // Assert
    assertEquals(Arrays.asList(HomeCard.values()), layout.cards().stream().map(HomeCardDTO::card).toList());
    assertTrue(layout.cards().stream().allMatch(HomeCardDTO::visible));
  }

  @Test
  @DisplayName("A saved layout comes back in its order with the hidden cards off")
  void saved() {
    // Arrange
    HomeLayout saved = new HomeLayout(ana);
    saved.arrange(List.of(HomeCard.WEEK, HomeCard.STUDENT_PASS), Set.of(HomeCard.STUDENT_PASS));
    when(homeLayoutRepository.findByUserNumber(ANA)).thenReturn(Optional.of(saved));

    // Act
    HomeLayoutDTO layout = homeLayoutService.getLayout(ana);

    // Assert
    assertEquals(new HomeCardDTO(HomeCard.WEEK, true), layout.cards().get(0));
    assertEquals(new HomeCardDTO(HomeCard.STUDENT_PASS, false), layout.cards().get(1));
    assertEquals(HomeCard.values().length, layout.cards().size());
  }

  @Test
  @DisplayName("Saving makes the row if it's missing, locks it, then saves the order and the hidden cards")
  void save() {
    // Arrange
    HomeLayout row = new HomeLayout(ana);
    when(homeLayoutRepository.lockByUserNumber(ANA)).thenReturn(Optional.of(row));
    HomeLayoutDTO request = new HomeLayoutDTO(List.of(
        new HomeCardDTO(HomeCard.STICKY_NOTES, true),
        new HomeCardDTO(HomeCard.TUTORING, false)));

    // Act
    homeLayoutService.saveLayout(ana, request);

    // Assert
    InOrder order = inOrder(homeLayoutRepository);
    order.verify(homeLayoutRepository).createIfMissing(ANA);
    order.verify(homeLayoutRepository).lockByUserNumber(ANA);
    assertEquals(List.of(HomeCard.STICKY_NOTES, HomeCard.TUTORING), row.getCards().subList(0, 2));
    assertTrue(row.isVisible(HomeCard.STICKY_NOTES));
    assertFalse(row.isVisible(HomeCard.TUTORING));
  }

}
