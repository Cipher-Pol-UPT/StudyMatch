package com.studymatch.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class GmailDefaultsTest {

  private final GmailDefaults gmailDefaults = new GmailDefaults();

  // what application.properties does with each variable
  private static String host(MockEnvironment environment) {
    return environment.resolvePlaceholders("${MAIL_HOST:localhost}");
  }

  @Test
  @DisplayName("With a Gmail login the email goes to Gmail, with STARTTLS, from that address")
  void usesGmailWhenTheLoginIsSet() {
    // Arrange
    MockEnvironment environment = new MockEnvironment().withProperty("MAIL_USERNAME", "studymatch@gmail.com");

    // Act
    gmailDefaults.postProcessEnvironment(environment, null);

    // Assert
    assertEquals("smtp.gmail.com", host(environment));
    assertEquals("587", environment.resolvePlaceholders("${MAIL_PORT:1025}"));
    assertEquals("true", environment.resolvePlaceholders("${MAIL_AUTH:false}"));
    assertEquals("true", environment.resolvePlaceholders("${MAIL_STARTTLS:false}"));
    assertEquals("studymatch@gmail.com", environment.resolvePlaceholders("${MAIL_FROM:no-reply@studymatch.com}"));
  }

  @Test
  @DisplayName("Without a login the email still goes to Mailpit")
  void keepsMailpitWithoutALogin() {
    // Arrange
    MockEnvironment environment = new MockEnvironment();

    // Act
    gmailDefaults.postProcessEnvironment(environment, null);

    // Assert
    assertEquals("localhost", host(environment));
    assertFalse(environment.getPropertySources().contains(GmailDefaults.SOURCE));
  }

  @Test
  @DisplayName("A blank login counts as none")
  void ignoresABlankLogin() {
    // Arrange
    MockEnvironment environment = new MockEnvironment().withProperty("MAIL_USERNAME", "  ");

    // Act
    gmailDefaults.postProcessEnvironment(environment, null);

    // Assert
    assertEquals("localhost", host(environment));
  }

  @Test
  @DisplayName("A MAIL_* variable someone set wins over the Gmail default")
  void keepsWhatWasSet() {
    // Arrange
    MockEnvironment environment = new MockEnvironment()
        .withProperty("MAIL_USERNAME", "studymatch@gmail.com")
        .withProperty("MAIL_HOST", "smtp.example.com")
        .withProperty("MAIL_FROM", "no-reply@example.com");

    // Act
    gmailDefaults.postProcessEnvironment(environment, null);

    // Assert
    assertEquals("smtp.example.com", host(environment));
    assertEquals("no-reply@example.com", environment.resolvePlaceholders("${MAIL_FROM:no-reply@studymatch.com}"));
    assertEquals("587", environment.resolvePlaceholders("${MAIL_PORT:1025}"));
  }

}
