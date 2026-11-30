package com.studymatch.dtos;

import com.studymatch.enums.NotificationLevel;

// the level a chat notifies at, and whether it's the user's chat level from the preferences or its own (GR11, #458)
public record ChatLevelDTO(NotificationLevel level, boolean followsDefault) {
}
