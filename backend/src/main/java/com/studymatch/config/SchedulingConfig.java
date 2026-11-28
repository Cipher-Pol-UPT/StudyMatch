package com.studymatch.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.studymatch.scheduling.LnsSolver;
import com.studymatch.scheduling.TimetableSolver;

// which solver builds the timetable, see docs/scheduling.md; its time limit is studymatch.schedule-seconds
@Configuration
public class SchedulingConfig {

  @Bean
  public TimetableSolver timetableSolver() {
    return new LnsSolver();
  }

}
