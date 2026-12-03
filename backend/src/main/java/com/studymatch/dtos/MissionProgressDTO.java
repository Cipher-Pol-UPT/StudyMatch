package com.studymatch.dtos;

import java.time.Instant;

import com.studymatch.enums.Mission;
import com.studymatch.enums.MissionCadence;

public record MissionProgressDTO(Mission mission, MissionCadence cadence, int goal, int progress, int coins,
    Instant completedAt, Instant resetsAt) {
}
