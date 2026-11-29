package com.studymatch.dtos;

import java.util.List;

// the preview: the slots by time, the group numbers that didn't fit and how many slots a clash took
public record PresentationPlanDTO(List<PresentationSlotDTO> slots, List<Integer> leftOver, int skipped) {
}
