package com.studymatch.config;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.studymatch.matching.BeeColonyMatching;
import com.studymatch.matching.GroupGenerator;

// which algorithm forms the groups and how hard it searches, see docs/group-matching.md for why the bee colony and
// these numbers
@Configuration
public class MatchingConfig {

  @Bean
  public GroupGenerator groupGenerator(@Value("${studymatch.matching-effort:250}") long effort,
      @Value("${studymatch.matching-max-seconds:10}") double maxSeconds,
      @Value("${studymatch.matching-rate:400000}") double rate) {
    return new GroupGenerator(BeeColonyMatching::new,
        new GroupGenerator.Search(effort, Duration.ofMillis(Math.round(maxSeconds * 1000)), rate));
  }

}
