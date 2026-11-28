package com.studymatch.dtos;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// GR12: a floor's new positions all in one go. rooms left out keep theirs
public record FloorLayoutRequestDTO(
    @NotBlank @Size(max = 50) String building,
    @NotNull @Min(-5) @Max(50) Integer floor,
    @NotEmpty @Size(max = 500) List<@NotNull @Valid RoomPositionDTO> rooms) {

}
