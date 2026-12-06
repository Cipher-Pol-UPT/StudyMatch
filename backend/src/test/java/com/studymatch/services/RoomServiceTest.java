package com.studymatch.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.enums.RoomType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Room;
import com.studymatch.repositories.RoomRepository;

class RoomServiceTest {

  private static final Long ID = 1L;

  private RoomRepository roomRepository;
  private RoomService roomService;

  @BeforeEach
  void setUp() {
    roomRepository = mock(RoomRepository.class);
    roomService = new RoomService(roomRepository);

    // save returns what it was given
    when(roomRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));
  }

  private static Room room(String code) {
    return new Room(code, "Edifício Principal", 4, RoomType.CLASSROOM, 30, "p4/" + code);
  }

  // deactivate and activate

  @Test
  @DisplayName("Deactivating marks the room inactive and keeps it")
  void deactivate() {
    // Arrange
    Room room = room("s401");
    when(roomRepository.findById(ID)).thenReturn(Optional.of(room));

    // Act
    roomService.deactivateRoom(ID);

    // Assert
    assertFalse(room.isActive());
    verify(roomRepository).save(room);
    verify(roomRepository, never()).delete(any());
  }

  @Test
  @DisplayName("Activating makes the room active again, its place is the model's so nothing can take it")
  void activate() {
    // Arrange
    Room room = room("s401");
    room.setActive(false);
    when(roomRepository.findById(ID)).thenReturn(Optional.of(room));

    // Act
    roomService.activateRoom(ID);

    // Assert
    assertTrue(room.isActive());
    verify(roomRepository).save(room);
  }

  @Test
  @DisplayName("A room that doesn't exist gets NOT_FOUND")
  void unknownRoom() {
    // Arrange
    when(roomRepository.findById(ID)).thenReturn(Optional.empty());

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> roomService.deactivateRoom(ID));

    // Assert
    assertEquals(ErrorCode.NOT_FOUND, e.getCode());
    verify(roomRepository, never()).save(any());
  }

  // list and book

  @Test
  @DisplayName("The list comes from the repository in building, floor and code order")
  void listRooms() {
    // Arrange
    List<Room> rooms = List.of(room("s401"));
    when(roomRepository.findAllByOrderByBuildingAscFloorAscCodeAsc()).thenReturn(rooms);

    // Act + Assert
    assertEquals(rooms, roomService.listRooms());
  }

  @Test
  @DisplayName("Booking an inactive room gets ROOM_INACTIVE naming it")
  void bookInactiveRoom() {
    // Arrange
    Room room = room("s401");
    room.setActive(false);
    when(roomRepository.findById(ID)).thenReturn(Optional.of(room));

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> roomService.bookRooms(List.of(ID)));

    // Assert
    assertEquals(ErrorCode.ROOM_INACTIVE, e.getCode());
    assertEquals(Map.of("room", "s401"), e.getParams());
    verify(roomRepository).lock("booking|1");
  }

}
