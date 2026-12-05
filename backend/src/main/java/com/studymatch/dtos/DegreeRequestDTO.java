package com.studymatch.dtos;

import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DegreeRequestDTO(
    @NotBlank @Size(max = 100) @PlainText String name,
    @NotNull @Min(1) @Max(6) Integer curricularYears) {

}
