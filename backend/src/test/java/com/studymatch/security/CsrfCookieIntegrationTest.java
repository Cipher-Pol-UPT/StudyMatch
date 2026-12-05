package com.studymatch.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import com.studymatch.models.Teacher;
import com.studymatch.repositories.TeacherRepository;

// mockmvc's csrf() swaps the cookie for a test token once any test uses it, so the real cookie is only seen on a
// real server, the Set-Cookie header the browser gets
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class CsrfCookieIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String EMAIL = "it.csrf.teacher@studymatch.com";

  @LocalServerPort
  private int port;

  @Autowired
  private TeacherRepository teacherRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  private Teacher teacher;

  // a real server commits, so the teacher is deleted after each test
  @BeforeEach
  void setUp() {
    teacher = new Teacher("it.csrf.teacher@example.com", EMAIL, "Test Teacher", passwordEncoder.encode(PASSWORD));
    teacher.setMustChangePassword(false);
    teacher = teacherRepository.save(teacher);
  }

  @AfterEach
  void tearDown() {
    teacherRepository.delete(teacher);
  }

  private URI url(String path) {
    return URI.create("http://localhost:" + port + path);
  }

  @Test
  @DisplayName("The CSRF cookie is SameSite=Lax like the session's, still readable by the frontend, and logs in")
  void csrfCookieAttributes() throws Exception {
    // Arrange
    HttpClient http = HttpClient.newHttpClient();

    // Act - the first request the page makes hands out the token
    String setCookie = http.send(HttpRequest.newBuilder(url("/users/me")).GET().build(), HttpResponse.BodyHandlers.discarding())
        .headers().allValues("Set-Cookie").stream()
        .filter(header -> header.startsWith("XSRF-TOKEN="))
        .findFirst()
        .orElseThrow();
    String token = setCookie.substring("XSRF-TOKEN=".length(), setCookie.indexOf(';'));

    // Assert - and the token works the way client.ts sends it back
    assertTrue(setCookie.contains("SameSite=Lax"), setCookie);
    assertFalse(setCookie.contains("HttpOnly"), setCookie);
    HttpResponse<Void> login = http.send(HttpRequest.newBuilder(url("/users/login"))
        .header("Cookie", "XSRF-TOKEN=" + token)
        .header("X-XSRF-TOKEN", token)
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + EMAIL + "\",\"password\":\"" + PASSWORD + "\"}"))
        .build(), HttpResponse.BodyHandlers.discarding());
    assertEquals(200, login.statusCode());
  }

}
