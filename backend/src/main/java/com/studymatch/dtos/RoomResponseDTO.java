package com.studymatch.dtos;

import com.studymatch.enums.RoomType;
import com.studymatch.models.Room;

// space is the room's key on the campus model, like p4/s401 (#478)
public record RoomResponseDTO(Long id, String code, String building, int floor, RoomType type, int capacity,
    String space, boolean active) {

  public static RoomResponseDTO from(Room room) {
    return new RoomResponseDTO(room.getId(), room.getCode(), room.getBuilding(), room.getFloor(), room.getType(),
        room.getCapacity(), room.getSpace(), room.isActive());
  }

}
