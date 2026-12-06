package com.studymatch.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;

// the frontend's proxy runs on the same machine and passes the user's ip in X-Forwarded-For. only tomcat reads that
// header, mockmvc doesn't, so this needs a real server. the test calls from localhost, like the proxy does
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ForwardedIpIntegrationTest {

  @LocalServerPort
  private int port;

  private URI url(String path) {
    return URI.create("http://localhost:" + port + path);
  }

  @Test
  @DisplayName("Behind the proxy each user's ip has its own limit, not one for everyone on localhost")
  void limitsByForwardedIp() throws Exception {
    // Arrange - nobody has these emails, so nothing is saved
    CookieManager cookies = new CookieManager();
    HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
    http.send(HttpRequest.newBuilder(url("/users/me")).GET().build(), HttpResponse.BodyHandlers.discarding());
    String token = cookies.getCookieStore().getCookies().stream()
        .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
        .map(HttpCookie::getValue)
        .findFirst()
        .orElseThrow();
    String id = UUID.randomUUID().toString().substring(0, 8);
    String guesser = "203.0.113." + (id.hashCode() & 0x7f);
    String someoneElse = "203.0.113." + (128 + (id.hashCode() & 0x7f));

    // Act
    for (int i = 0; i < LoginAttemptLimiter.MAX_FAILURES_PER_IP; i++) {
      assertEquals(401, login(http, token, guesser, "it.fwd." + id + "." + i + "@studymatch.com").statusCode());
    }
    HttpResponse<String> blocked = login(http, token, guesser, "it.fwd." + id + ".last@studymatch.com");
    HttpResponse<String> other = login(http, token, someoneElse, "it.fwd." + id + ".last@studymatch.com");

    // Assert
    assertEquals(429, blocked.statusCode());
    assertTrue(blocked.body().contains("TOO_MANY_LOGIN_ATTEMPTS"), blocked.body());
    assertEquals(401, other.statusCode());
  }

  private HttpResponse<String> login(HttpClient http, String token, String forwardedFor, String email) throws Exception {
    return http.send(HttpRequest.newBuilder(url("/users/login"))
        .header("Content-Type", "application/json")
        .header("X-XSRF-TOKEN", token)
        .header("X-Forwarded-For", forwardedFor)
        .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + email + "\",\"password\":\"WrongPass1\"}"))
        .build(), HttpResponse.BodyHandlers.ofString());
  }

}
