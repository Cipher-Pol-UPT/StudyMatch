package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

// save the preview as the teacher left it, a session per group in one room
public record PresentationsRequestDTO(
    @NotNull Long roomId,
    @NotEmpty List<@Valid @NotNull Slot> slots) {

  public record Slot(
      @NotNull Long groupId,
      @NotNull LocalDate date,
      @NotNull @JsonFormat(pattern = "HH:mm") LocalTime start,
      @NotNull @JsonFormat(pattern = "HH:mm") LocalTime end) {
  }

}
