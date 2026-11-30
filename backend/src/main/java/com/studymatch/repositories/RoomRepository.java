package com.studymatch.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.studymatch.models.Room;

public interface RoomRepository extends JpaRepository<Room, Long> {

  List<Room> findAllByOrderByBuildingAscFloorAscCodeAsc();

  // two bookings of one room wait on a lock named after it until the first commits (GR14). the void function in
  // from gives one row, so there's something to return
  @Query(value = "select 1 from pg_advisory_xact_lock(hashtext(:key))", nativeQuery = true)
  int lock(String key);

}
