package com.studymatch.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

// a control character is Unicode's Cc: 0-31, 127 and 128-159
public class PlainTextValidator implements ConstraintValidator<PlainText, String> {

  private boolean multiline;

  @Override
  public void initialize(PlainText annotation) {
    multiline = annotation.multiline();
  }

  @Override
  public boolean isValid(String value, ConstraintValidatorContext context) {
    return value == null || value.chars().noneMatch(this::refused);
  }

  private boolean refused(int c) {
    if (Character.getType(c) != Character.CONTROL) {
      return false;
    }
    return !multiline || (c != '\n' && c != '\r' && c != '\t');
  }

}
