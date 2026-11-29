package com.studymatch.events;

import java.util.List;

import com.studymatch.dtos.UnavailableSlotDTO;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Teacher;

// published when a teacher saves slots they hadn't marked before, only those
public record SlotsMarkedEvent(Teacher teacher, AcademicYear academicYear, List<UnavailableSlotDTO> slots) {
}
