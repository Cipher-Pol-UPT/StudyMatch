package com.studymatch.dtos;

import com.studymatch.enums.NotificationCategory;

public record CategoryPreferenceDTO(NotificationCategory category, boolean on) {
}
