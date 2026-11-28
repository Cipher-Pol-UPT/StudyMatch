package com.studymatch.dtos;

import java.time.LocalDateTime;

import com.studymatch.models.ClassSection;
import com.studymatch.models.Lesson;
import com.studymatch.models.Room;
import com.studymatch.models.Subject;
import com.studymatch.models.Teacher;

// one lesson of a timetable's week. teacher is null in a room's timetable, which never says who's in it (#359),
// and when the class has no teacher
public record TimetableLessonDTO(Long lessonId, Long subjectEditionId, String subjectCode, String subject,
    String classSection, Long teacherNumber, String teacher, Long roomId, String room, LocalDateTime startsAt,
    LocalDateTime endsAt) {

  public static TimetableLessonDTO from(Lesson lesson, boolean withTeacher) {
    ClassSection section = lesson.getClassSection();
    Subject subject = section.getSubjectEdition().getSubject();
    Teacher teacher = withTeacher ? section.getTeacher() : null;
    Room room = lesson.getRoom();
    return new TimetableLessonDTO(lesson.getId(), section.getSubjectEdition().getId(), subject.getCode(),
        subject.getName(), section.getCode(), teacher == null ? null : teacher.getNumber(),
        teacher == null ? null : teacher.getName(), room == null ? null : room.getId(),
        room == null ? null : room.getCode(), lesson.getStartsAt(), lesson.getEndsAt());
  }

}
