package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

// one place a session can move to (#349), and the timetable's penalty with it there: lower is better
public record MoveOptionDTO(DayOfWeek day, @JsonFormat(pattern = "HH:mm") LocalTime start,
    @JsonFormat(pattern = "HH:mm") LocalTime end, Long roomId, String room, int penalty) {
}
