package com.studymatch.config;

import java.util.Map;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

// real email whenever the Gmail login is there (#647): with MAIL_USERNAME set, in the environment or backend/.env, the
// MAIL_* variables nobody set default to Gmail instead of Mailpit. without it everything still goes to Mailpit
public class GmailDefaults implements EnvironmentPostProcessor, Ordered {

  static final String SOURCE = "gmailDefaults";

  @Override
  public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
    String username = environment.getProperty("MAIL_USERNAME");
    if (username == null || username.isBlank()) {
      return;
    }
    // last, so a MAIL_* variable someone did set still wins. Gmail only sends from the account's own address
    environment.getPropertySources().addLast(new MapPropertySource(SOURCE, Map.of(
        "MAIL_HOST", "smtp.gmail.com",
        "MAIL_PORT", "587",
        "MAIL_AUTH", "true",
        "MAIL_STARTTLS", "true",
        "MAIL_FROM", username)));
  }

  // after backend/.env has been read
  @Override
  public int getOrder() {
    return ConfigDataEnvironmentPostProcessor.ORDER + 1;
  }

}
