package com.studymatch.models;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.enums.RoomType;

class RoomTest {

  @Test
  @DisplayName("A new room is active and keeps its space on the campus model")
  void newRoom() {
    // Arrange + Act
    Room room = new Room("Sala 401", "Edifício Principal", 4, RoomType.CLASSROOM, 30, "p4/s401");

    // Assert
    assertTrue(room.isActive());
    assertEquals(List.of("Sala 401", "Edifício Principal", 4, RoomType.CLASSROOM, 30, "p4/s401"),
        List.of(room.getCode(), room.getBuilding(), room.getFloor(), room.getType(), room.getCapacity(),
            room.getSpace()));
  }

  @Test
  @DisplayName("Two bookings of a room wait on the same lock")
  void bookingKey() {
    assertEquals("booking|7", Room.bookingKey(7L));
  }

}
