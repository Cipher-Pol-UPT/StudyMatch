package com.studymatch.validation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.studymatch.dtos.CategoryRequestDTO;
import com.studymatch.dtos.FieldErrorDTO;
import com.studymatch.dtos.ReplyTicketRequestDTO;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

class PlainTextValidatorTest {

  private static Validator validator;

  @BeforeAll
  static void createValidator() {
    // the same validation engine spring uses, slow to build so only once
    validator = Validation.buildDefaultValidatorFactory().getValidator();
  }

  private static List<FieldErrorDTO> errors(Object request) {
    Set<ConstraintViolation<Object>> violations = validator.validate(request);
    return violations.stream().map(FieldErrorDTO::from).toList();
  }

  // a line break, a tab, NUL, ESC, DEL and NEL (the C1 one, 133)
  @ParameterizedTest(name = "U+{0}")
  @ValueSource(ints = { 0x0A, 0x0D, 0x09, 0x00, 0x1B, 0x7F, 0x85 })
  @DisplayName("A name with any control character is the field error INVALID, with no params")
  void nameRefusesControlCharacters(int character) {
    // Act
    List<FieldErrorDTO> errors = errors(new CategoryRequestDTO("Sports" + (char) character + "Club"));

    // Assert
    assertEquals(List.of(new FieldErrorDTO("name", "INVALID", Map.of())), errors);
  }

  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = { "Ciência de Dados", "Clube de Xadrez ♟", "Música 🎵", "Non breaking space" })
  @DisplayName("Accents, symbols, emoji and a non-breaking space are fine in a name")
  void nameTakesNormalText(String name) {
    // Act + Assert
    assertTrue(errors(new CategoryRequestDTO(name)).isEmpty());
  }

  @Test
  @DisplayName("Text with more than one line keeps its line breaks and tabs")
  void multilineTakesLineBreaks() {
    // Act + Assert
    assertTrue(errors(new ReplyTicketRequestDTO("Hello,\r\n\tthe file:\nis broken")).isEmpty());
  }

  @ParameterizedTest(name = "U+{0}")
  @ValueSource(ints = { 0x00, 0x07, 0x1B, 0x7F, 0x85 })
  @DisplayName("Text with more than one line still refuses the other control characters")
  void multilineRefusesTheRest(int character) {
    // Act
    List<FieldErrorDTO> errors = errors(new ReplyTicketRequestDTO("Hello" + (char) character));

    // Assert
    assertEquals(List.of(new FieldErrorDTO("text", "INVALID", Map.of())), errors);
  }

  @Test
  @DisplayName("No text at all is left to the other checks")
  void nullIsValid() {
    // Act + Assert
    assertTrue(new PlainTextValidator().isValid(null, null));
  }

}
