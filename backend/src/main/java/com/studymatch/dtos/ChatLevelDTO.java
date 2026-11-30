package com.studymatch.dtos;

import com.studymatch.enums.NotificationLevel;

// the level a chat notifies at, whether it's the user's chat level from the preferences or its own, and that chat
// level, so the menu can say what Default means (GR11, #458)
public record ChatLevelDTO(NotificationLevel level, boolean followsDefault, NotificationLevel defaultLevel) {
}
