package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.studymatch.models.ClassSection;
import com.studymatch.models.ScheduleEntry;
import com.studymatch.models.Subject;

// a teacher's published class: one their new slots fall on, to confirm before saving (#349), or any of them for the
// availability grid (#662)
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
