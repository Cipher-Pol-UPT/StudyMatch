package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

// generate presentation sessions: the periods are cut into slots of minutes, one group each
public record PresentationPlanRequestDTO(
    @NotEmpty List<@Valid @NotNull Period> periods,
    @NotNull Long roomId,
    @NotNull @Positive Integer minutes) {

  public record Period(
      @NotNull LocalDate date,
      @NotNull @JsonFormat(pattern = "HH:mm") LocalTime start,
      @NotNull @JsonFormat(pattern = "HH:mm") LocalTime end) {
  }

}
