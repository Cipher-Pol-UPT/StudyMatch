package com.studymatch.dtos;

import java.time.LocalDateTime;

import com.studymatch.models.Rating;

// anonymous on purpose, who wrote it is never sent. subjectId tells apart two subjects with the same name (#665)
public record RatingDTO(String subject, Long subjectId, int stars, String comment, LocalDateTime ratedAt) {

  public static RatingDTO from(Rating rating) {
    return new RatingDTO(rating.getTutorRole().getSubject().getName(), rating.getTutorRole().getSubject().getId(),
        rating.getStars(), rating.getComment(),
        rating.getRatedAt());
  }

}
