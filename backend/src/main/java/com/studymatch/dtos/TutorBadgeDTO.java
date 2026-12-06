package com.studymatch.dtos;

// subjectId tells apart two subjects with the same name, so a badge opens only its own ratings (#665)
public record TutorBadgeDTO(String subject, Long subjectId, Double averageRating, long ratingCount) {

}
