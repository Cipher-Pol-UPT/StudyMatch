package com.studymatch.services;

import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Room;
import com.studymatch.repositories.RoomRepository;

@Service
public class RoomService {

  private final RoomRepository roomRepository;

  public RoomService(RoomRepository roomRepository) {
    this.roomRepository = roomRepository;
  }

  // GR12: what already uses the room keeps it, it's only left out of new schedules and sessions
  @Transactional
  public Room deactivateRoom(Long id) {
    Room room = getRoom(id);
    room.setActive(false);
    return roomRepository.save(room);
  }

  @Transactional
  public Room activateRoom(Long id) {
    Room room = getRoom(id);
    room.setActive(true);
    return roomRepository.save(room);
  }

  @Transactional(readOnly = true)
  public List<Room> listRooms() {
    return roomRepository.findAllByOrderByBuildingAscFloorAscCodeAsc();
  }

  @Transactional(readOnly = true)
  public Room getRoom(Long id) {
    return roomRepository.findById(id)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // evaluation sessions (#353): the rooms in the order given, locked in id order so two bookings can't deadlock
  @Transactional
  public List<Room> bookRooms(List<Long> ids) {
    ids.stream().distinct().sorted().forEach(id -> roomRepository.lock(Room.bookingKey(id)));
    List<Room> rooms = ids.stream().distinct().map(this::getRoom).toList();
    rooms.stream().filter(room -> !room.isActive()).findFirst().ifPresent(room -> {
      throw new StudyMatchException(ErrorCode.ROOM_INACTIVE, Map.of("room", room.getCode()));
    });
    return rooms;
  }

}
