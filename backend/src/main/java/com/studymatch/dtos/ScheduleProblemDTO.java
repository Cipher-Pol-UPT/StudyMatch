package com.studymatch.dtos;

import java.util.Map;

import com.studymatch.exceptions.ErrorCode;

// one thing that stops a semester's timetable, translated like an error code; params say which subject, class,
// teacher or room type and, for the counts, the minutes needed and free
public record ScheduleProblemDTO(ErrorCode code, Map<String, Object> params) {
}
