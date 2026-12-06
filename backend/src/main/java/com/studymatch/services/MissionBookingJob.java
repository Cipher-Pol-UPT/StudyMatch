package com.studymatch.services;

import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@Profile("!test")
public class MissionBookingJob {

  private final MissionService missions;

  public MissionBookingJob(MissionService missions) {
    this.missions = missions;
  }

  @Scheduled(fixedDelay = 30_000)
  public void creditStartedBookings() {
    missions.creditStartedBookings();
  }
}
