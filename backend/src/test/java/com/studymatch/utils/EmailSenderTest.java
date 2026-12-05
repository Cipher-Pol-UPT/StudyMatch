package com.studymatch.utils;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import com.studymatch.models.User;

class EmailSenderTest {

  private JavaMailSender mailSender;
  private EmailSender emailSender;

  @BeforeEach
  void setUp() {
    // fake mail server, real EmailSender (no Spring here, so @Async does nothing and it runs right away)
    mailSender = mock(JavaMailSender.class);
    emailSender = new EmailSender(mailSender, "no-reply@test.com");
  }

  // the email that was handed to the (fake) mail server
  private SimpleMailMessage sentMessage() {
    ArgumentCaptor<SimpleMailMessage> message = ArgumentCaptor.forClass(SimpleMailMessage.class);
    verify(mailSender).send(message.capture());
    return message.getValue();
  }

  @Test
  @DisplayName("The email goes from our address to the given one")
  void addresses() {
    // Act
    emailSender.sendPasswordResetCode("ana@example.com", "123456");

    // Assert
    SimpleMailMessage message = sentMessage();
    assertEquals("no-reply@test.com", message.getFrom());
    assertArrayEquals(new String[] { "ana@example.com" }, message.getTo());
  }

  @Test
  @DisplayName("The text has the code and how long it lasts, in both languages")
  void textHasCodeAndValidity() {
    // Act
    emailSender.sendPasswordResetCode("ana@example.com", "004821");

    // Assert - leading zeros kept, and the minutes come from the same rule the model uses
    String text = sentMessage().getText();
    assertTrue(text.contains("004821"));
    assertTrue(text.contains("durante " + User.RESET_CODE_VALID_MINUTES + " minutos"));
    assertTrue(text.contains("valid for " + User.RESET_CODE_VALID_MINUTES + " minutes"));
  }

  @Test
  @DisplayName("If the mail server fails, nothing blows up")
  void failedSendDoesNotThrow() {
    // Arrange
    doThrow(new MailSendException("mail server down")).when(mailSender).send(any(SimpleMailMessage.class));

    // Act + Assert
    assertDoesNotThrow(() -> emailSender.sendPasswordResetCode("ana@example.com", "123456"));
  }

  // account credentials

  @Test
  @DisplayName("The account email has the name, the institutional email and the one-time password")
  void credentialsEmail() {
    // Act
    emailSender.sendAccountCredentials("ana@example.com", "Ana Test", "ana.test@test.com", "Ab3dEf7hJk9m");

    // Assert
    SimpleMailMessage message = sentMessage();
    assertArrayEquals(new String[] { "ana@example.com" }, message.getTo());
    assertTrue(message.getText().contains("Ana Test"));
    assertTrue(message.getText().contains("ana.test@test.com"));
    assertTrue(message.getText().contains("Ab3dEf7hJk9m"));
  }

  @Test
  @DisplayName("Unlike the reset code, a failed account email is passed on so the admin finds out")
  void failedCredentialsEmailIsPassedOn() {
    // Arrange
    doThrow(new MailSendException("mail server down")).when(mailSender).send(any(SimpleMailMessage.class));

    // Act + Assert
    assertThrows(MailSendException.class,
        () -> emailSender.sendAccountCredentials("ana@example.com", "Ana Test", "ana.test@test.com", "Ab3dEf7hJk9m"));
  }

  // support tickets

  @Test
  @DisplayName("The ticket email goes to the guest with the subject they wrote and their link")
  void supportTicketLink() {
    // Act
    emailSender.sendSupportTicketLink("guest@example.com", "Can't log in", "https://test.com/support/abc123");

    // Assert
    SimpleMailMessage message = sentMessage();
    assertEquals("no-reply@test.com", message.getFrom());
    assertArrayEquals(new String[] { "guest@example.com" }, message.getTo());
    assertTrue(message.getText().contains("Can't log in"));
    assertTrue(message.getText().contains("https://test.com/support/abc123"));
  }

  @Test
  @DisplayName("If the ticket email fails, the ticket is still saved (nothing blows up)")
  void failedSupportTicketLinkDoesNotThrow() {
    // Arrange
    doThrow(new MailSendException("mail server down")).when(mailSender).send(any(SimpleMailMessage.class));

    // Act + Assert
    assertDoesNotThrow(
        () -> emailSender.sendSupportTicketLink("guest@example.com", "Can't log in", "https://test.com/support/abc123"));
  }

  @Test
  @DisplayName("An answered ticket says there's a new answer, with the new link")
  void supportTicketAnswered() {
    // Act
    emailSender.sendSupportTicketUpdate("guest@example.com", "Can't log in", "https://test.com/support/new1", false);

    // Assert
    String text = sentMessage().getText();
    assertTrue(text.contains("Responderam ao seu pedido \"Can't log in\""));
    assertTrue(text.contains("There's a new answer on your request \"Can't log in\""));
    assertTrue(text.contains("https://test.com/support/new1"));
    assertFalse(text.contains("resolved"));
  }

  @Test
  @DisplayName("A resolved ticket says it was resolved")
  void supportTicketResolved() {
    // Act
    emailSender.sendSupportTicketUpdate("guest@example.com", "Can't log in", "https://test.com/support/new2", true);

    // Assert
    String text = sentMessage().getText();
    assertTrue(text.contains("Foi resolvido o seu pedido \"Can't log in\""));
    assertTrue(text.contains("We resolved your request \"Can't log in\""));
    assertFalse(text.contains("new answer"));
  }

  @Test
  @DisplayName("If the update email fails, the answer is still saved (nothing blows up)")
  void failedSupportTicketUpdateDoesNotThrow() {
    // Arrange
    doThrow(new MailSendException("mail server down")).when(mailSender).send(any(SimpleMailMessage.class));

    // Act + Assert
    assertDoesNotThrow(() -> emailSender.sendSupportTicketUpdate("guest@example.com", "Can't log in",
        "https://test.com/support/new3", true));
  }

}
