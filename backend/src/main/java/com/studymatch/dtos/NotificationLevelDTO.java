package com.studymatch.dtos;

import com.studymatch.enums.NotificationLevel;

import jakarta.validation.constraints.NotNull;

// the level chats notify at unless they have their own, from the preferences (GR11, #458)
public record NotificationLevelDTO(@NotNull NotificationLevel level) {
}
