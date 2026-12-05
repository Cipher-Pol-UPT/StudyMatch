package com.studymatch.dtos;

import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoryRequestDTO(@NotBlank @Size(max = 100) @PlainText String name) {

}
