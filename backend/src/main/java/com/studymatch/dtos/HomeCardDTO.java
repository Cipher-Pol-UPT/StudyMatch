package com.studymatch.dtos;

import com.studymatch.enums.HomeCard;

import jakarta.validation.constraints.NotNull;

// one card of the student home and whether it shows (#543)
public record HomeCardDTO(@NotNull HomeCard card, @NotNull Boolean visible) {
}
