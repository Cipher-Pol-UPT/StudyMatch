package com.studymatch.dtos;

import java.time.LocalDateTime;

import com.studymatch.models.Rating;

public record PendingTutorRatingDTO(Long roomId, String subjectName, String tutorName, LocalDateTime endsAt,
    LocalDateTime closesAt) {

  public PendingTutorRatingDTO(Long roomId, String subjectName, String tutorName, LocalDateTime endsAt) {
    this(roomId, subjectName, tutorName, endsAt, endsAt.plusDays(Rating.RATING_WINDOW_DAYS));
  }
}
