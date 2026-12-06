package com.studymatch.dtos;

import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ApplyTutorRequestDTO(@NotNull Long subjectId,
    @Size(max = 500) @PlainText(multiline = true) String motivation) {
}
