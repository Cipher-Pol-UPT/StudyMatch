package com.studymatch.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableScheduling
public class MissionConfig {

  @Bean
  public Clock missionClock() {
    return Clock.system(ZoneId.of("Europe/Lisbon"));
  }
}
