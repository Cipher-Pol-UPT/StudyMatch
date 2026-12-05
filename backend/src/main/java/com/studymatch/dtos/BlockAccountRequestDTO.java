package com.studymatch.dtos;

import com.studymatch.validation.PlainText;
import com.studymatch.validation.PlainTexts;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BlockAccountRequestDTO(@NotBlank @Size(max = 500) @PlainText(multiline = true) String reason) {

  public BlockAccountRequestDTO {
    if (reason != null) {
      reason = PlainTexts.stripMultiline(reason);
    }
  }

}
