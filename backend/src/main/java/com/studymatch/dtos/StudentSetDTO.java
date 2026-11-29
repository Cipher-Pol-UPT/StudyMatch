package com.studymatch.dtos;

// the students who follow the same timetable: one degree, one curricular year and one class code (GR13)
public record StudentSetDTO(Long degreeId, String degree, int curricularYear, String classSection) {
}
