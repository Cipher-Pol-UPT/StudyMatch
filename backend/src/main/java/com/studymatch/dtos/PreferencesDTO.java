package com.studymatch.dtos;

import java.util.List;

import com.studymatch.enums.NotificationLevel;

// a user's preferences (#458): only the categories their role gets, suggestions null for a teacher
public record PreferencesDTO(List<CategoryPreferenceDTO> categories, NotificationLevel chatLevel,
    Boolean studyRoomSuggestions) {
}
