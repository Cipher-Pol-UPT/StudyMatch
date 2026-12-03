package com.studymatch.dtos;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

// the student home's cards in order (#543). read, it has every card; saved, the ones left out go at the end and show
public record HomeLayoutDTO(@NotNull List<@NotNull @Valid HomeCardDTO> cards) {
}
