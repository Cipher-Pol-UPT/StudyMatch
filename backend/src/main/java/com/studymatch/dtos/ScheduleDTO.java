package com.studymatch.dtos;

import java.time.LocalDateTime;
import java.util.List;

import com.studymatch.enums.ScheduleStatus;

// a semester's timetable: days and gaps are its penalty, lower is better. the page picks a student set, teacher or
// room from the entries
public record ScheduleDTO(Long id, int startYear, int semester, ScheduleStatus status, int days, int gaps,
    int seconds, LocalDateTime generatedAt, List<ScheduleEntryDTO> entries) {
}
