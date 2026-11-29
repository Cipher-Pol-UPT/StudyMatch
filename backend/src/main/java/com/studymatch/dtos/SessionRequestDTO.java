package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

// schedule evaluation sessions: the students are every class, group and number given together, split across the
// rooms in student number order. a list left out is empty
public record SessionRequestDTO(
    @NotNull LocalDate date,
    @NotNull @JsonFormat(pattern = "HH:mm") LocalTime start,
    @NotNull @JsonFormat(pattern = "HH:mm") LocalTime end,
    @NotEmpty List<@NotNull Long> roomIds,
    List<@NotNull String> classSections,
    List<@NotNull Long> groupIds,
    List<@NotNull Long> studentNumbers) {

  public SessionRequestDTO {
    classSections = classSections == null ? List.of() : classSections;
    groupIds = groupIds == null ? List.of() : groupIds;
    studentNumbers = studentNumbers == null ? List.of() : studentNumbers;
  }

}
