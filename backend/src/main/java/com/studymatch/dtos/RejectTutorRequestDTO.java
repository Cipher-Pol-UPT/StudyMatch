package com.studymatch.dtos;

import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.Size;

// approve tutor application (#81): the rejection reason is optional
public record RejectTutorRequestDTO(@Size(max = 500) @PlainText(multiline = true) String reason) {
}
