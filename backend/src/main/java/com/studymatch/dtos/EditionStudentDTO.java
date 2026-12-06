package com.studymatch.dtos;

// one row of a teacher's student list; categoryLevel is for this subject's category, attendance only in this subject.
// attendance is null both for an active statute and before any lesson, specialStatute says which (#672)
public record EditionStudentDTO(Long number, String name, String classSection, PersonalityProfileDTO personalityProfile,
    Double categoryLevel, Double attendance, boolean specialStatute) {
}
