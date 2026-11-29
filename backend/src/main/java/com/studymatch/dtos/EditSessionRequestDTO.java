package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.constraints.NotNull;

// change a session: its new time and room, and every student it has after the change
public record EditSessionRequestDTO(
    @NotNull LocalDate date,
    @NotNull @JsonFormat(pattern = "HH:mm") LocalTime start,
    @NotNull @JsonFormat(pattern = "HH:mm") LocalTime end,
    @NotNull Long roomId,
    @NotNull List<@NotNull Long> studentNumbers) {
}
