package com.studymatch.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

// text a person typed: no control characters, which break lists, CSV files, PDFs and emails and are never meant (#620).
// a name is one line, so it can't have a line break or a tab either. multiline text (messages, descriptions)
// keeps its line breaks and tabs. null is left to @NotNull/@NotBlank. sent as the field error INVALID
@Documented
@Constraint(validatedBy = PlainTextValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.TYPE_USE })
@Retention(RetentionPolicy.RUNTIME)
public @interface PlainText {

  boolean multiline() default false;

  String message() default "INVALID";

  Class<?>[] groups() default {};

  Class<? extends Payload>[] payload() default {};

}
