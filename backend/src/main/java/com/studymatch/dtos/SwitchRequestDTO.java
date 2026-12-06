package com.studymatch.dtos;

import jakarta.validation.constraints.NotNull;

// turning one preference on or off (#458)
public record SwitchRequestDTO(@NotNull Boolean on) {
}
