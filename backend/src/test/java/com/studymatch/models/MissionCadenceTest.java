package com.studymatch.models;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.LocalDate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.enums.MissionCadence;

class MissionCadenceTest {

  @Test
  @DisplayName("One-off missions keep their original progress across daily and weekly boundaries")
  void oneOffDoesNotReset() {
    LocalDate sunday = LocalDate.of(2026, 9, 6);
    assertEquals(MissionCadence.ONE_OFF.startOf(sunday), MissionCadence.ONE_OFF.startOf(sunday.plusDays(1)));
    assertNull(MissionCadence.ONE_OFF.nextStart(sunday));
  }

  @Test
  @DisplayName("The weekly period changes on Monday and the daily period changes every day")
  void periodBoundaries() {
    LocalDate sunday = LocalDate.of(2026, 9, 6);
    LocalDate monday = sunday.plusDays(1);
    assertEquals(sunday.minusDays(6), MissionCadence.WEEKLY.startOf(sunday));
    assertEquals(monday, MissionCadence.WEEKLY.nextStart(sunday));
    assertEquals(monday, MissionCadence.WEEKLY.startOf(monday));
    assertEquals(sunday, MissionCadence.DAILY.startOf(sunday));
    assertEquals(monday, MissionCadence.DAILY.nextStart(sunday));
  }
}
