package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.constraints.NotNull;

// the option Staff picked, as the options listed it
public record MoveDecisionDTO(@NotNull DayOfWeek day, @NotNull @JsonFormat(pattern = "HH:mm") LocalTime start,
    @NotNull Long roomId) {
}
