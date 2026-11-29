package com.studymatch.dtos;

import java.time.LocalDateTime;

import com.studymatch.models.Lesson;

// one lesson Staff can take attendance of; an extra one has no end and no room
public record HeldLessonDTO(LocalDateTime startsAt, LocalDateTime endsAt, String room, boolean recorded) {

  public static HeldLessonDTO from(Lesson lesson) {
    return new HeldLessonDTO(lesson.getStartsAt(), lesson.getEndsAt(),
        lesson.getRoom() == null ? null : lesson.getRoom().getCode(), lesson.isAttendanceRegistered());
  }

}
