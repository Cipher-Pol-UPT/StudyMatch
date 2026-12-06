package com.studymatch.utils;

import java.time.Duration;
import java.util.Map;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// an open Meet space on the one StudyMatch Google account set up on the server. Open, so students join
// without knocking: nobody from that account is there to let them in
@Component
public class GoogleMeetLinkGenerator implements MeetLinkGenerator {

  private static final Logger log = LoggerFactory.getLogger(GoogleMeetLinkGenerator.class);

  static final String TOKEN_URL = "https://oauth2.googleapis.com/token";
  static final String SPACES_URL = "https://meet.googleapis.com/v2/spaces";
  // it runs inside the create transaction, so a Google that hangs can't hold the request and its connection
  static final Duration TIMEOUT = Duration.ofSeconds(5);
  private static final Pattern MEET_LINK = Pattern.compile("^https://meet\\.google\\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$");

  private final RestClient restClient;
  private final String clientId;
  private final String clientSecret;
  private final String refreshToken;

  @Autowired
  public GoogleMeetLinkGenerator(@Value("${studymatch.google.client-id}") String clientId,
      @Value("${studymatch.google.client-secret}") String clientSecret,
      @Value("${studymatch.google.refresh-token}") String refreshToken) {
    this(RestClient.builder().requestFactory(withTimeouts()), clientId, clientSecret, refreshToken);
  }

  // the tests hand in a builder bound to a fake server
  GoogleMeetLinkGenerator(RestClient.Builder builder, String clientId, String clientSecret, String refreshToken) {
    this.restClient = builder.build();
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.refreshToken = refreshToken;
  }

  static SimpleClientHttpRequestFactory withTimeouts() {
    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(TIMEOUT);
    factory.setReadTimeout(TIMEOUT);
    return factory;
  }

  @Override
  public boolean isSetUp() {
    return !clientId.isBlank() && !clientSecret.isBlank() && !refreshToken.isBlank();
  }

  @Override
  public String createLink() {
    if (!isSetUp()) {
      log.warn("Google isn't set up (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN), no Meet link");
      throw new StudyMatchException(ErrorCode.MEET_LINK_UNAVAILABLE);
    }
    String token;
    try {
      token = accessToken();
    } catch (RestClientResponseException e) {
      Map<?, ?> body = bodyOf(e);
      log.warn("Google refused the refresh token, no Meet link: {} - {}", googleError(e, body), tokenHint(body));
      throw new StudyMatchException(ErrorCode.MEET_LINK_UNAVAILABLE);
    } catch (RestClientException e) {
      log.warn("Google couldn't give an access token, no Meet link: {}", e.getMessage());
      throw new StudyMatchException(ErrorCode.MEET_LINK_UNAVAILABLE);
    }
    try {
      Map<?, ?> space = createSpace(token);
      Object link = space == null ? null : space.get("meetingUri");
      if (link instanceof String meetLink && MEET_LINK.matcher(meetLink).matches()) {
        return meetLink;
      }
      log.warn("Google created the Meet space but gave no link");
    } catch (RestClientResponseException e) {
      log.warn("Google refused to create the Meet space: {}", googleError(e, bodyOf(e)));
    } catch (RestClientException e) {
      log.warn("Google couldn't create the Meet space: {}", e.getMessage());
    }
    throw new StudyMatchException(ErrorCode.MEET_LINK_UNAVAILABLE);
  }

  // what Google said, never what was sent: the token endpoint answers {"error", "error_description"}, the Meet API
  // {"error": {"status", "message"}}. Nothing in either is a secret
  private static String googleError(RestClientResponseException e, Map<?, ?> body) {
    StringBuilder text = new StringBuilder("HTTP ").append(e.getStatusCode().value());
    Object error = body == null ? null : body.get("error");
    if (error instanceof Map<?, ?> details) {
      append(text, details.get("status"));
      append(text, details.get("message"));
    } else {
      append(text, error);
      append(text, body == null ? null : body.get("error_description"));
    }
    return text.toString();
  }

  // invalid_grant is a refresh token that expired or was revoked: a Google app still in Testing makes ones that
  // last 7 days. invalid_client is a wrong client id or secret
  private static String tokenHint(Map<?, ?> body) {
    Object error = body == null ? null : body.get("error");
    if ("invalid_grant".equals(error)) {
      return "The refresh token expired or was revoked, set up a new GOOGLE_REFRESH_TOKEN (README, Google Meet links)";
    }
    if ("invalid_client".equals(error)) {
      return "Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET";
    }
    return "See the README, Google Meet links";
  }

  // read once per refusal and handed to both, null when Google's answer isn't JSON
  private static Map<?, ?> bodyOf(RestClientResponseException e) {
    try {
      return e.getResponseBodyAs(Map.class);
    } catch (RuntimeException notJson) {
      return null;
    }
  }

  // Google's own words, cut short so an odd answer can't flood the log
  private static void append(StringBuilder text, Object part) {
    if (part instanceof String value && !value.isBlank()) {
      text.append(' ').append(value.length() > 200 ? value.substring(0, 200) : value);
    }
  }

  // a new access token from the refresh token each time. The refresh token lasts until it's revoked, or 7 days
  // when the Google app is still in Testing (#448)
  private String accessToken() {
    MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
    form.add("client_id", clientId);
    form.add("client_secret", clientSecret);
    form.add("refresh_token", refreshToken);
    form.add("grant_type", "refresh_token");
    Map<?, ?> token = restClient.post().uri(TOKEN_URL)
        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
        .body(form)
        .retrieve()
        .body(Map.class);
    if (token == null || !(token.get("access_token") instanceof String value)) {
      throw new RestClientException("Google gave no access token");
    }
    return value;
  }

  private Map<?, ?> createSpace(String accessToken) {
    return restClient.post().uri(SPACES_URL)
        .headers(headers -> headers.setBearerAuth(accessToken))
        .contentType(MediaType.APPLICATION_JSON)
        .body(Map.of("config", Map.of("accessType", "OPEN")))
        .retrieve()
        .body(Map.class);
  }

}
