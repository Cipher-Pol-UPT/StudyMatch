package com.studymatch.dtos;

import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BlockAccountRequestDTO(@NotBlank @Size(max = 500) @PlainText(multiline = true) String reason) {

  public BlockAccountRequestDTO {
    if (reason != null) {
      reason = reason.trim();
    }
  }

}
