package com.studymatch.dtos;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import com.studymatch.models.EvaluationSession;
import com.studymatch.models.Student;

// started means it can't be changed any more
public record EvaluationSessionDTO(Long id, LocalDateTime startsAt, LocalDateTime endsAt, Long roomId, String room,
    int capacity, boolean started, List<SessionStudentDTO> students) {

  public record SessionStudentDTO(Long number, String name, String classSection) {

    public static SessionStudentDTO from(Student student, Map<Long, String> classOf) {
      return new SessionStudentDTO(student.getNumber(), student.getName(), classOf.get(student.getNumber()));
    }

  }

  // classOf is each student's class in the edition, by number
  public static EvaluationSessionDTO from(EvaluationSession session, Map<Long, String> classOf, LocalDateTime now) {
    return new EvaluationSessionDTO(session.getId(), session.getStartsAt(), session.getEndsAt(),
        session.getRoom().getId(), session.getRoom().getCode(), session.getRoom().getCapacity(),
        session.hasStarted(now),
        session.getStudents().stream()
            .sorted(Comparator.comparing(Student::getNumber))
            .map(student -> SessionStudentDTO.from(student, classOf))
            .toList());
  }

}
