package com.studymatch.dtos;

import java.time.Instant;
import java.util.List;

// today's store (#550), cheapest first, and when it changes: the next midnight in Lisbon
public record StoreDTO(List<StoreItemDTO> items, Instant changesAt) {
}
