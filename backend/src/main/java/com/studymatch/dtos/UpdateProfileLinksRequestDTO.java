package com.studymatch.dtos;

import java.util.Map;

import com.studymatch.enums.ProfileLink;

import jakarta.validation.constraints.NotNull;

// every link after the change (#547): a platform left out, null or blank is removed. The values are checked by
// ProfileLink, so each mistake gets its own error code
public record UpdateProfileLinksRequestDTO(@NotNull Map<ProfileLink, String> links) {

}
