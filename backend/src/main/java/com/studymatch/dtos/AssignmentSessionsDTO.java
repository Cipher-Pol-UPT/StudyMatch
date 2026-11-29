package com.studymatch.dtos;

import java.util.List;

import com.studymatch.dtos.EvaluationSessionDTO.SessionStudentDTO;

// an assignment's sessions, and who still has none (GR14), empty once everyone has one
public record AssignmentSessionsDTO(List<EvaluationSessionDTO> sessions, List<SessionStudentDTO> withoutSession) {
}
