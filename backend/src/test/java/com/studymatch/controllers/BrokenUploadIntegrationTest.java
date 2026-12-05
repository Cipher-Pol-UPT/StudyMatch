package com.studymatch.controllers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import com.studymatch.models.Staff;
import com.studymatch.repositories.StaffRepository;

// mockmvc never parses a multipart body, only the real server does, so this one runs it
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class BrokenUploadIntegrationTest {

  private static final String PASSWORD = "Test1234";
  private static final String EMAIL = "it.upload.staff@studymatch.com";

  @LocalServerPort
  private int port;

  @Autowired
  private StaffRepository staffRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  private Staff staff;
  private CookieManager cookies;
  private HttpClient http;

  // a real server commits, so the staff member is deleted after each test
  @BeforeEach
  void setUp() throws Exception {
    staff = new Staff("it.upload.staff@example.com", EMAIL, "Staff Test", passwordEncoder.encode(PASSWORD));
    staff.setMustChangePassword(false);
    staff = staffRepository.save(staff);

    cookies = new CookieManager();
    http = HttpClient.newBuilder().cookieHandler(cookies).build();
    http.send(HttpRequest.newBuilder(url("/users/me")).GET().build(), HttpResponse.BodyHandlers.discarding());
    HttpResponse<Void> login = http.send(HttpRequest.newBuilder(url("/users/login"))
        .header("Content-Type", "application/json")
        .header("X-XSRF-TOKEN", csrfToken())
        .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + EMAIL + "\",\"password\":\"" + PASSWORD + "\"}"))
        .build(), HttpResponse.BodyHandlers.discarding());
    assertEquals(200, login.statusCode());
    // the token can change on login, so the latest one is read again
    http.send(HttpRequest.newBuilder(url("/users/me")).GET().build(), HttpResponse.BodyHandlers.discarding());
  }

  @AfterEach
  void tearDown() {
    staffRepository.delete(staff);
  }

  private URI url(String path) {
    return URI.create("http://localhost:" + port + path);
  }

  private String csrfToken() {
    return cookies.getCookieStore().getCookies().stream()
        .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
        .map(HttpCookie::getValue)
        .findFirst()
        .orElseThrow();
  }

  private HttpResponse<String> upload(String path, String contentType, String body) throws Exception {
    return http.send(HttpRequest.newBuilder(url(path))
        .header("Content-Type", contentType)
        .header("X-XSRF-TOKEN", csrfToken())
        .POST(HttpRequest.BodyPublishers.ofString(body))
        .build(), HttpResponse.BodyHandlers.ofString());
  }

  // the file is parsed before the endpoint runs, so ids that don't exist get the same answer
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = { "/students/import/preview", "/subject-editions/1/enrolments/import",
      "/subject-editions/1/assignments/1/groups/import" })
  @DisplayName("A multipart body that stops halfway is INVALID_FILE")
  void brokenMultipart(String path) throws Exception {
    // Arrange - the file part starts and the body ends before its closing boundary
    String body = "--cut\r\nContent-Disposition: form-data; name=\"file\"; filename=\"rows.csv\"\r\n"
        + "Content-Type: text/csv\r\n\r\nname,personalEmail\nAna";

    // Act
    HttpResponse<String> response = upload(path, "multipart/form-data; boundary=cut", body);

    // Assert
    assertEquals(400, response.statusCode());
    assertTrue(response.body().contains("\"code\":\"INVALID_FILE\""), response.body());
  }

  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = { "multipart/form-data", "application/json" })
  @DisplayName("An upload that isn't multipart, or has no boundary, is INVALID_FILE")
  void notMultipart(String contentType) throws Exception {
    // Act
    HttpResponse<String> response = upload("/students/import/preview", contentType, "{\"file\":\"rows.csv\"}");

    // Assert
    assertEquals(400, response.statusCode());
    assertTrue(response.body().contains("\"code\":\"INVALID_FILE\""), response.body());
  }

  @Test
  @DisplayName("An endpoint that takes JSON still answers 415 to something else, it isn't an upload")
  void jsonEndpointKeepsItsStatus() throws Exception {
    // Act
    HttpResponse<String> response = upload("/students/import", "text/plain", "[]");

    // Assert
    assertEquals(415, response.statusCode());
    assertFalse(response.body().contains("INVALID_FILE"), response.body());
  }

}
