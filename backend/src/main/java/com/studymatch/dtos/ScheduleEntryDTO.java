package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

// one weekly session of a class, start and end like "08:30": teacher is null if the class lost its teacher after
// generating
public record ScheduleEntryDTO(Long subjectEditionId, String subject, String classSection, int session,
    Long teacherNumber, String teacher, List<StudentSetDTO> studentSets, Long roomId, String room, DayOfWeek day,
    @JsonFormat(pattern = "HH:mm") LocalTime start, @JsonFormat(pattern = "HH:mm") LocalTime end) {
}
