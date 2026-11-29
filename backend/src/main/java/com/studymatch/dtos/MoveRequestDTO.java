package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.studymatch.enums.MoveRequestStatus;
import com.studymatch.models.MoveRequest;
import com.studymatch.models.Subject;

// a move request (#349): the class, its session, and the day and start it had when the teacher marked the slot
public record MoveRequestDTO(Long id, Long subjectEditionId, String subjectCode, String subject, String classSection,
    int session, Long teacherNumber, String teacher, DayOfWeek day, @JsonFormat(pattern = "HH:mm") LocalTime start,
    MoveRequestStatus status, LocalDateTime createdAt) {

  public static MoveRequestDTO from(MoveRequest request) {
    Subject subject = request.getClassSection().getSubjectEdition().getSubject();
    return new MoveRequestDTO(request.getId(), request.getClassSection().getSubjectEdition().getId(),
        subject.getCode(), subject.getName(), request.getClassSection().getCode(), request.getSession(),
        request.getTeacher().getNumber(), request.getTeacher().getName(), request.getDay(), request.getStart(),
        request.getStatus(), request.getCreatedAt());
  }

}
