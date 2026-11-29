package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.studymatch.models.ClassSection;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Subject;

// a published class the teacher's new slots fall on (#349), so the page can ask them to confirm
public record ClassInSlotDTO(Long subjectEditionId, String subjectCode, String subject, String classSection,
    int semester, DayOfWeek day, @JsonFormat(pattern = "HH:mm") LocalTime start,
    @JsonFormat(pattern = "HH:mm") LocalTime end) {

  public static ClassInSlotDTO from(int semester, ScheduleEntry entry) {
    ClassSection section = entry.getClassSection();
    Subject subject = section.getSubjectEdition().getSubject();
    return new ClassInSlotDTO(section.getSubjectEdition().getId(), subject.getCode(), subject.getName(),
        section.getCode(), semester, entry.getDay(), entry.getStart(), entry.getEnd());
  }

}
