package com.studymatch.dtos;

import jakarta.validation.constraints.NotNull;

// the session of the same assignment the student goes to
public record MoveStudentRequestDTO(@NotNull Long sessionId) {
}
