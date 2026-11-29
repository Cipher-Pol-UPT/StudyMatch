package com.studymatch.dtos;

import java.time.LocalDateTime;
import java.util.List;

import com.studymatch.dtos.EvaluationSessionDTO.SessionStudentDTO;

// one group's slot in the preview, nothing saved yet
public record PresentationSlotDTO(Long groupId, int groupNumber, LocalDateTime startsAt, LocalDateTime endsAt,
    List<SessionStudentDTO> students) {
}
