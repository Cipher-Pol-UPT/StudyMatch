package com.studymatch.models;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Method;
import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.RegexPatternTypeFilter;

// the developer badge (#545) is only set on the database by backend/scripts/developers.sql
class DeveloperFlagTest {

  @Test
  @DisplayName("Every new account, of any role, starts without the developer badge")
  void offByDefault() {
    assertFalse(ModelTestData.student("Test Student").isDeveloper());
    assertFalse(new Teacher("t@example.com", "teacher@test.com", "Test Teacher", "hash").isDeveloper());
    assertFalse(new Staff("s@example.com", "staff@test.com", "Test Staff", "hash").isDeveloper());
    assertFalse(new Admin("a@example.com", "admin@test.com", "Test Admin", "hash").isDeveloper());
  }

  @Test
  @DisplayName("Nothing in the code can turn it on: accounts have no method that changes it")
  void noSetter() {
    // Act
    List<String> changers = Arrays.stream(User.class.getMethods())
        .map(Method::getName)
        .filter(name -> name.toLowerCase().contains("developer") && !name.equals("isDeveloper"))
        .toList();

    // Assert
    assertEquals(List.of(), changers);
  }

  @Test
  @DisplayName("No request body has a developer field, so no endpoint can take one")
  void noRequestTakesIt() throws ClassNotFoundException {
    // Arrange
    ClassPathScanningCandidateComponentProvider scanner = new ClassPathScanningCandidateComponentProvider(false);
    scanner.addIncludeFilter(new RegexPatternTypeFilter(Pattern.compile(".*RequestDTO")));
    List<Class<?>> requests = new ArrayList<>();
    for (BeanDefinition definition : scanner.findCandidateComponents("com.studymatch.dtos")) {
      requests.add(Class.forName(definition.getBeanClassName()));
    }

    // Act
    List<String> withDeveloper = requests.stream()
        .filter(request -> request.isRecord() && Arrays.stream(request.getRecordComponents())
            .map(RecordComponent::getName).anyMatch(name -> name.equalsIgnoreCase("developer")))
        .map(Class::getSimpleName)
        .toList();

    // Assert
    assertTrue(requests.size() > 50, "the scan found the request DTOs");
    assertEquals(List.of(), withDeveloper);
  }

}
