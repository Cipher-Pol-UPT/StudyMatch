package com.studymatch.dtos;

import java.time.LocalDateTime;

// GR14 warning: a student's lesson at the session's time, one row per lesson. saving anyway is allowed
public record LessonOverlapDTO(Long number, String name, String subject, String classSection,
    LocalDateTime startsAt, LocalDateTime endsAt) {
}
