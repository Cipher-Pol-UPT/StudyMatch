package com.studymatch.controllers;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.RoomResponseDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.services.RoomService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/rooms/")
@Tag(name = "Rooms", description = "The university's rooms, the campus model's teaching spaces, and whether they're available")
public class RoomController {

  private final RoomService roomService;

  public RoomController(RoomService roomService) {
    this.roomService = roomService;
  }

  // any logged-in user: Staff turn them on and off, the campus map (#368) shows them to everyone
  @GetMapping
  @Operation(summary = "Every room, inactive ones included, by building, floor and code")
  public ResponseEntity<List<RoomResponseDTO>> listRooms() {
    return ResponseEntity.ok(roomService.listRooms().stream().map(RoomResponseDTO::from).toList());
  }

  @GetMapping("{id}")
  @Operation(summary = "One room")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<RoomResponseDTO> getRoom(@PathVariable Long id) {
    return ResponseEntity.ok(RoomResponseDTO.from(roomService.getRoom(id)));
  }

  @PutMapping("{id}/deactivate")
  @PreAuthorize("hasRole('STAFF')")
  @Operation(summary = "Deactivate a room, what already uses it keeps it")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<RoomResponseDTO> deactivateRoom(@PathVariable Long id) {
    return ResponseEntity.ok(RoomResponseDTO.from(roomService.deactivateRoom(id)));
  }

  @PutMapping("{id}/activate")
  @PreAuthorize("hasRole('STAFF')")
  @Operation(summary = "Activate a room again")
  @ErrorCodes(ErrorCode.NOT_FOUND)
  public ResponseEntity<RoomResponseDTO> activateRoom(@PathVariable Long id) {
    return ResponseEntity.ok(RoomResponseDTO.from(roomService.activateRoom(id)));
  }

}
