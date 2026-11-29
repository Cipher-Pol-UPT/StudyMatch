package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.dtos.PresentationPlanRequestDTO.Period;
import com.studymatch.services.EvaluationSessionService.Slot;

class PresentationSlotsTest {

  private static final LocalDate MONDAY = LocalDate.of(2090, 3, 6);
  private static final LocalDate TUESDAY = MONDAY.plusDays(1);

  private static Period period(LocalDate date, String start, String end) {
    return new Period(date, LocalTime.parse(start), LocalTime.parse(end));
  }

  private static Slot slot(LocalDate date, String start, String end) {
    return new Slot(date.atTime(LocalTime.parse(start)), date.atTime(LocalTime.parse(end)));
  }

  @Test
  @DisplayName("an hour in slots of 20 minutes is three back to back slots ending on the hour")
  void exactFit() {
    // Arrange
    List<Period> periods = List.of(period(MONDAY, "09:00", "10:00"));

    // Act
    List<Slot> slots = EvaluationSessionService.cutSlots(periods, 20);

    // Assert
    assertEquals(List.of(slot(MONDAY, "09:00", "09:20"), slot(MONDAY, "09:20", "09:40"),
        slot(MONDAY, "09:40", "10:00")), slots);
  }

  @Test
  @DisplayName("ten minutes left at the end of a period aren't a slot")
  void leftoverDropped() {
    // Arrange
    List<Period> periods = List.of(period(MONDAY, "09:00", "10:10"));

    // Act
    List<Slot> slots = EvaluationSessionService.cutSlots(periods, 20);

    // Assert
    assertEquals(3, slots.size());
    assertEquals(MONDAY.atTime(10, 0), slots.getLast().endsAt());
  }

  @Test
  @DisplayName("a period one minute shorter than a slot has none, one exactly as long has one")
  void periodAsLongAsASlot() {
    // Arrange
    List<Period> shorter = List.of(period(MONDAY, "09:00", "09:19"));
    List<Period> exact = List.of(period(MONDAY, "09:00", "09:20"));

    // Act
    List<Slot> none = EvaluationSessionService.cutSlots(shorter, 20);
    List<Slot> one = EvaluationSessionService.cutSlots(exact, 20);

    // Assert
    assertTrue(none.isEmpty());
    assertEquals(List.of(slot(MONDAY, "09:00", "09:20")), one);
  }

  @Test
  @DisplayName("periods given out of order are cut in time order")
  void periodsInTimeOrder() {
    // Arrange
    List<Period> periods = List.of(period(TUESDAY, "09:00", "09:30"), period(MONDAY, "14:00", "14:30"),
        period(MONDAY, "09:00", "09:30"));

    // Act
    List<Slot> slots = EvaluationSessionService.cutSlots(periods, 30);

    // Assert
    assertEquals(List.of(slot(MONDAY, "09:00", "09:30"), slot(MONDAY, "14:00", "14:30"),
        slot(TUESDAY, "09:00", "09:30")), slots);
  }

  @Test
  @DisplayName("slots that only touch don't overlap, one minute into the other does")
  void overlaps() {
    // Arrange
    Slot first = slot(MONDAY, "09:00", "09:20");
    Slot touching = slot(MONDAY, "09:20", "09:40");
    Slot inside = slot(MONDAY, "09:19", "09:39");

    // Act + Assert
    assertFalse(first.overlaps(touching));
    assertFalse(touching.overlaps(first));
    assertTrue(first.overlaps(inside));
    assertTrue(inside.overlaps(first));
  }

}
