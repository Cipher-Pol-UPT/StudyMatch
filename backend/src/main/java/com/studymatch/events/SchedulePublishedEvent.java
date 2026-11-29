package com.studymatch.events;

import com.studymatch.models.AcademicYear;

// published after a semester's timetable is published, so open move requests can be checked again
public record SchedulePublishedEvent(AcademicYear academicYear, int semester) {
}
