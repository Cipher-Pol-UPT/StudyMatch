package com.studymatch.dtos;

import com.studymatch.models.Room;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

// where one room goes in edit room positions, the same bounds as registering it
public record RoomPositionDTO(
    @NotNull Long id,
    @NotNull @Min(0) @Max(Room.GRID_SIZE - 1) Integer x,
    @NotNull @Min(0) @Max(Room.GRID_SIZE - 1) Integer y,
    @NotNull @Min(1) @Max(Room.GRID_SIZE) Integer width,
    @NotNull @Min(1) @Max(Room.GRID_SIZE) Integer depth) {

}
