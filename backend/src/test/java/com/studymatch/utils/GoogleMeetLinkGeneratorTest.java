package com.studymatch.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.SocketTimeoutException;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// the log is read too: it has to say why Google refused, never with the secrets (#448)
@ExtendWith(OutputCaptureExtension.class)
class GoogleMeetLinkGeneratorTest {

  private static final String TOKEN = "{\"access_token\":\"test-access-token\",\"expires_in\":3599}";

  private RestClient.Builder builder;
  private MockRestServiceServer google;

  // a fake Google answering on the real addresses
  @BeforeEach
  void setUp() {
    builder = RestClient.builder();
    google = MockRestServiceServer.bindTo(builder).build();
  }

  private GoogleMeetLinkGenerator generator(String clientId) {
    return new GoogleMeetLinkGenerator(builder, clientId, "test-secret", "test-refresh-token");
  }

  private void tokenIsGiven() {
    google.expect(requestTo(GoogleMeetLinkGenerator.TOKEN_URL))
        .andExpect(method(HttpMethod.POST))
        .andExpect(content().formDataContains(Map.of("grant_type", "refresh_token",
            "refresh_token", "test-refresh-token", "client_id", "test-client")))
        .andRespond(withSuccess(TOKEN, MediaType.APPLICATION_JSON));
  }

  private void assertUnavailable(GoogleMeetLinkGenerator generator) {
    StudyMatchException e = assertThrows(StudyMatchException.class, generator::createLink);
    assertEquals(ErrorCode.MEET_LINK_UNAVAILABLE, e.getCode());
  }

  @Test
  @DisplayName("Creates an open Meet space, so students join without knocking, and returns its link")
  void createsLink() {
    // Arrange
    GoogleMeetLinkGenerator generator = generator("test-client");
    tokenIsGiven();
    google.expect(requestTo(GoogleMeetLinkGenerator.SPACES_URL))
        .andExpect(method(HttpMethod.POST))
        .andExpect(header("Authorization", "Bearer test-access-token"))
        .andExpect(jsonPath("$.config.accessType").value("OPEN"))
        .andRespond(withSuccess("{\"name\":\"spaces/test\",\"meetingUri\":\"https://meet.google.com/xyz-wxyz-xyz\","
            + "\"meetingCode\":\"xyz-wxyz-xyz\"}", MediaType.APPLICATION_JSON));

    // Act
    String link = generator.createLink();

    // Assert
    assertEquals("https://meet.google.com/xyz-wxyz-xyz", link);
    google.verify();
  }

  @Test
  @DisplayName("Not set up on the server gives MEET_LINK_UNAVAILABLE without calling Google")
  void notSetUp() {
    // Act + Assert
    assertUnavailable(generator(""));
    google.verify();
  }

  @Test
  @DisplayName("It's only set up with all three Google values, a blank one counts as missing (#681)")
  void setUpNeedsAllThree() {
    // Act + Assert
    assertTrue(new GoogleMeetLinkGenerator(builder, "id", "secret", "token").isSetUp());
    assertFalse(new GoogleMeetLinkGenerator(builder, " ", "secret", "token").isSetUp());
    assertFalse(new GoogleMeetLinkGenerator(builder, "id", "", "token").isSetUp());
    assertFalse(new GoogleMeetLinkGenerator(builder, "id", "secret", "").isSetUp());
    google.verify();
  }

  private void tokenRefusedWith(String body) {
    google.expect(requestTo(GoogleMeetLinkGenerator.TOKEN_URL))
        .andRespond(withStatus(HttpStatus.BAD_REQUEST).body(body).contentType(MediaType.APPLICATION_JSON));
  }

  private static void assertNoSecrets(CapturedOutput log) {
    assertFalse(log.getAll().contains("test-refresh-token"));
    assertFalse(log.getAll().contains("test-secret"));
    assertFalse(log.getAll().contains("test-access-token"));
  }

  @Test
  @DisplayName("An expired refresh token (invalid_grant) gives MEET_LINK_UNAVAILABLE and says to set up a new one")
  void tokenExpired(CapturedOutput log) {
    // Arrange - what Google answers once a Testing app's 7 days are up
    tokenRefusedWith("{\"error\":\"invalid_grant\",\"error_description\":\"Token has been expired or revoked.\"}");

    // Act
    assertUnavailable(generator("test-client"));

    // Assert
    assertTrue(log.getAll().contains("HTTP 400 invalid_grant Token has been expired or revoked."));
    assertTrue(log.getAll().contains("set up a new GOOGLE_REFRESH_TOKEN"));
    // Google's description already ends in a dot, so the hint mustn't add another
    assertFalse(log.getAll().contains(".."));
    assertNoSecrets(log);
    google.verify();
  }

  @Test
  @DisplayName("A wrong client (invalid_client) gives MEET_LINK_UNAVAILABLE and points at the client id and secret")
  void clientRefused(CapturedOutput log) {
    // Arrange
    tokenRefusedWith("{\"error\":\"invalid_client\",\"error_description\":\"The OAuth client was not found.\"}");

    // Act
    assertUnavailable(generator("test-client"));

    // Assert
    assertTrue(log.getAll().contains("HTTP 400 invalid_client The OAuth client was not found."));
    assertTrue(log.getAll().contains("Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET"));
    assertNoSecrets(log);
  }

  @Test
  @DisplayName("A refusal that isn't JSON still gives MEET_LINK_UNAVAILABLE with its status")
  void tokenRefusedWithoutJson(CapturedOutput log) {
    // Arrange
    google.expect(requestTo(GoogleMeetLinkGenerator.TOKEN_URL))
        .andRespond(withStatus(HttpStatus.BAD_GATEWAY).body("<html>bad gateway</html>").contentType(MediaType.TEXT_HTML));

    // Act
    assertUnavailable(generator("test-client"));

    // Assert
    assertTrue(log.getAll().contains("Google refused the refresh token, no Meet link: HTTP 502"));
    assertNoSecrets(log);
  }

  @Test
  @DisplayName("The Meet API refusing the space logs its status and message")
  void spaceForbidden(CapturedOutput log) {
    // Arrange - the API not enabled, or the scope missing from the token
    tokenIsGiven();
    google.expect(requestTo(GoogleMeetLinkGenerator.SPACES_URL))
        .andRespond(withStatus(HttpStatus.FORBIDDEN).contentType(MediaType.APPLICATION_JSON)
            .body("{\"error\":{\"code\":403,\"message\":\"Request had insufficient authentication scopes.\","
                + "\"status\":\"PERMISSION_DENIED\"}}"));

    // Act
    assertUnavailable(generator("test-client"));

    // Assert
    assertTrue(log.getAll().contains("HTTP 403 PERMISSION_DENIED Request had insufficient authentication scopes."));
    assertNoSecrets(log);
  }

  @Test
  @DisplayName("A space created without a link gives MEET_LINK_UNAVAILABLE")
  void spaceWithoutLink() {
    // Arrange
    tokenIsGiven();
    google.expect(requestTo(GoogleMeetLinkGenerator.SPACES_URL))
        .andRespond(withSuccess("{\"name\":\"spaces/test\"}", MediaType.APPLICATION_JSON));

    // Act + Assert
    assertUnavailable(generator("test-client"));
  }

  @Test
  @DisplayName("Google failing to create the space gives MEET_LINK_UNAVAILABLE")
  void spaceRefused() {
    // Arrange
    tokenIsGiven();
    google.expect(requestTo(GoogleMeetLinkGenerator.SPACES_URL)).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

    // Act + Assert
    assertUnavailable(generator("test-client"));
  }

  @Test
  @DisplayName("Google not answering in time gives MEET_LINK_UNAVAILABLE instead of hanging")
  void googleTimesOut() {
    // Arrange
    tokenIsGiven();
    google.expect(requestTo(GoogleMeetLinkGenerator.SPACES_URL)).andRespond(withException(new SocketTimeoutException()));

    // Act + Assert
    assertUnavailable(generator("test-client"));
  }

  @Test
  @DisplayName("The real client gives up after 5 seconds to connect and 5 to read")
  void realClientHasTimeouts() {
    // Act
    SimpleClientHttpRequestFactory factory = GoogleMeetLinkGenerator.withTimeouts();

    // Assert - without them a Google that hangs would hold the create request and its database connection
    assertEquals(5000, ReflectionTestUtils.getField(factory, "connectTimeout"));
    assertEquals(5000, ReflectionTestUtils.getField(factory, "readTimeout"));
  }

}
