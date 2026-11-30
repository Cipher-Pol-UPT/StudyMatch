package com.studymatch.dtos;

import com.studymatch.enums.NotificationLevel;

// a chat's own level, null to follow the user's chat level again (GR11, #458)
public record ChatLevelRequestDTO(NotificationLevel level) {
}
