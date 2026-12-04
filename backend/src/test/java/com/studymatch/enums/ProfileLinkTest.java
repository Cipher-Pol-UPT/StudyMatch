package com.studymatch.enums;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

class ProfileLinkTest {

  private static final String TRACK = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC";

  // usernames

  @ParameterizedTest(name = "{0} takes \"{1}\"")
  @CsvSource(delimiter = '|', value = {
      "INSTAGRAM   | a",
      "INSTAGRAM   | test.user_01",
      "INSTAGRAM   | abcdefghijabcdefghijabcdefghij",
      "X           | a",
      "X           | Test_User",
      "X           | abcdefghijabcde",
      "LINKEDIN    | test-user-123",
      "LINKEDIN    | abc",
      "GITHUB      | a",
      "GITHUB      | test-user",
      "GITHUB      | abcdefghijabcdefghijabcdefghijabcdefghi",
      "DISCORD     | test.user_1",
      "DISCORD     | ab",
      "TIKTOK      | test.user_1",
      "TIKTOK      | ab",
      "YOUTUBE     | Test-User.channel_1",
      "YOUTUBE     | João·Matemática",
      "YOUTUBE     | abcdefghijabcdefghijabcdefghij",
      "YOUTUBE     | 王",
      "YOUTUBE     | 민",
      "YOUTUBE     | 王王王王王王王王王王",
      "YOUTUBE     | あい",
      "YOUTUBE     | カタ",
      "YOUTUBE     | カー",
      "YOUTUBE     | ሰላ",
      "YOUTUBE     | ああああああああああああああああああああ",
      "YOUTUBE     | 東京ちゃんねる",
      "TWITCH      | test_user",
      "TWITCH      | abcd",
      "FACEBOOK    | test.user",
      "REDDIT      | Test_User-1",
      "STEAM       | test_user-1",
      "STEAM       | 76561197960287930",
      "XBOX        | Test Gamer 12",
      "XBOX        | TestGamer#1234",
      "PLAYSTATION | Test_User-1",
  })
  void takesAValidUsername(ProfileLink link, String username) {
    // Act + Assert
    assertEquals(link == ProfileLink.DISCORD ? username.toLowerCase() : username, link.check(username));
  }

  @ParameterizedTest(name = "{0} rejects \"{1}\"")
  @CsvSource(delimiter = '|', value = {
      // too long, or characters the platform doesn't allow
      "INSTAGRAM   | abcdefghijabcdefghijabcdefghijk",
      "INSTAGRAM   | .test",
      "INSTAGRAM   | test.",
      "INSTAGRAM   | test..user",
      "INSTAGRAM   | test-user",
      "X           | abcdefghijabcdef",
      "X           | test.user",
      "LINKEDIN    | ab",
      "LINKEDIN    | test_user",
      "GITHUB      | -test",
      "GITHUB      | test-",
      "GITHUB      | test--user",
      "GITHUB      | abcdefghijabcdefghijabcdefghijabcdefghij",
      "GITHUB      | test_user",
      "DISCORD     | a",
      "DISCORD     | test..user",
      "DISCORD     | test-user",
      "DISCORD     | abcdefghijabcdefghijabcdefghijabc",
      "TIKTOK      | a",
      "TIKTOK      | test.",
      "TIKTOK      | abcdefghijabcdefghijabcde",
      "YOUTUBE     | ab",
      "YOUTUBE     | test user",
      "YOUTUBE     | abcdefghijabcdefghijabcdefghijk",
      "YOUTUBE     | _test",
      "YOUTUBE     | test-",
      "YOUTUBE     | .test",
      "YOUTUBE     | test·",
      "YOUTUBE     | 王王王王王王王王王王王",
      "YOUTUBE     | あ",
      "YOUTUBE     | あああああああああああああああああああああ",
      "TWITCH      | abc",
      "TWITCH      | _test",
      "TWITCH      | test-user",
      "FACEBOOK    | test",
      "FACEBOOK    | test_user",
      "REDDIT      | ab",
      "REDDIT      | abcdefghijabcdefghijk",
      "REDDIT      | test.user",
      "STEAM       | a",
      "STEAM       | test.user",
      "XBOX        | 1Gamer",
      "XBOX        | Test  Gamer",
      "XBOX        | abcdefghijabcdef",
      "XBOX        | TestGamer#12345",
      "PLAYSTATION | ab",
      "PLAYSTATION | 1test",
      "PLAYSTATION | abcdefghijabcdefg",
      "PLAYSTATION | test.user",
  })
  void rejectsAnInvalidUsername(ProfileLink link, String username) {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> link.check(username));

    // Assert
    assertEquals(ErrorCode.INVALID_PROFILE_USERNAME, e.getCode());
    assertEquals(Map.of("link", link.name()), e.getParams());
  }

  @Test
  @DisplayName("A YouTube handle with an accent typed as its own character is saved composed, counted once")
  void youtubeHandleIsComposed() {
    // Act + Assert
    assertEquals("Canal_São", ProfileLink.YOUTUBE.check("@Canal_Sa\u0303o"));
  }

  @Test
  @DisplayName("A username is saved without the spaces around it and the @ in front")
  void usernameIsTidied() {
    // Act + Assert
    assertEquals("test_user", ProfileLink.X.check("  @test_user "));
    assertEquals("test.user", ProfileLink.INSTAGRAM.check("@test.user"));
  }

  @Test
  @DisplayName("A Discord username is saved in lowercase, the way Discord shows it")
  void discordIsLowercase() {
    // Act + Assert
    assertEquals("test.user", ProfileLink.DISCORD.check("Test.User"));
  }

  @Test
  @DisplayName("Only one @ is taken off, a second one is a mistake")
  void onlyOneAtIsTakenOff() {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> ProfileLink.GITHUB.check("@@test"));

    // Assert
    assertEquals(ErrorCode.INVALID_PROFILE_USERNAME, e.getCode());
  }

  // website

  @ParameterizedTest(name = "The website takes {0}")
  @ValueSource(strings = { "https://example.com", "https://www.example.com/about-me?lang=en#top",
      "https://sub.example.pt:8443/path" })
  void websiteTakesHttps(String url) {
    // Act + Assert
    assertEquals(url, ProfileLink.WEBSITE.check(url));
  }

  @Test
  @DisplayName("The website is saved without the spaces around it")
  void websiteIsTrimmed() {
    // Act + Assert
    assertEquals("https://example.com", ProfileLink.WEBSITE.check("  https://example.com "));
  }

  @ParameterizedTest(name = "The website rejects {0} for not being https")
  @ValueSource(strings = { "http://example.com", "ftp://example.com", "javascript://example.com" })
  void websiteMustBeHttps(String url) {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> ProfileLink.WEBSITE.check(url));

    // Assert
    assertEquals(ErrorCode.WEBSITE_NOT_HTTPS, e.getCode());
  }

  @ParameterizedTest(name = "The website rejects {0}")
  @ValueSource(strings = { "example.com", "https://", "https://localhost", "https://user:pass@example.com",
      "https://exa mple.com", "not a website" })
  void websiteMustBeAWebsite(String url) {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> ProfileLink.WEBSITE.check(url));

    // Assert
    assertEquals(ErrorCode.INVALID_WEBSITE, e.getCode());
  }

  @Test
  @DisplayName("A website over 500 characters is rejected")
  void websiteHasAMaximumLength() {
    // Arrange
    String url = "https://example.com/" + "a".repeat(ProfileLink.MAX_LENGTH);

    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> ProfileLink.WEBSITE.check(url));

    // Assert
    assertEquals(ErrorCode.INVALID_WEBSITE, e.getCode());
  }

  // spotify

  @ParameterizedTest(name = "Spotify takes a {0}")
  @ValueSource(strings = { "track", "artist", "album", "playlist" })
  void spotifyTakesEachKind(String kind) {
    // Arrange
    String link = "https://open.spotify.com/" + kind + "/4uLU6hMCjMI75M1A2tKUQC";

    // Act + Assert
    assertEquals(link, ProfileLink.SPOTIFY.check(link));
  }

  @ParameterizedTest(name = "Spotify saves {0} as the plain link")
  @ValueSource(strings = { TRACK + "?si=abc123", "https://open.spotify.com/intl-pt/track/4uLU6hMCjMI75M1A2tKUQC",
      "https://open.spotify.com/intl-pt-BR/track/4uLU6hMCjMI75M1A2tKUQC/", "  " + TRACK + " ",
      "HTTPS://OPEN.SPOTIFY.COM/track/4uLU6hMCjMI75M1A2tKUQC" })
  void spotifyIsSavedPlain(String link) {
    // Act + Assert
    assertEquals(TRACK, ProfileLink.SPOTIFY.check(link));
  }

  @ParameterizedTest(name = "Spotify rejects {0}")
  @ValueSource(strings = { "http://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
      "https://spotify.com/track/4uLU6hMCjMI75M1A2tKUQC", "https://open.spotify.com.evil.com/track/4uLU6hMCjMI75M1A2tKUQC",
      "https://open.spotify.com/episode/4uLU6hMCjMI75M1A2tKUQC", "https://open.spotify.com/show/4uLU6hMCjMI75M1A2tKUQC",
      "https://open.spotify.com/track/short", "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC/extra",
      "https://open.spotify.com:444/track/4uLU6hMCjMI75M1A2tKUQC", "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
      "https://open.spotify.com/user/test", "not a link" })
  void spotifyRejectsOtherLinks(String link) {
    // Act
    StudyMatchException e = assertThrows(StudyMatchException.class, () -> ProfileLink.SPOTIFY.check(link));

    // Assert
    assertEquals(ErrorCode.INVALID_SPOTIFY_LINK, e.getCode());
  }

}
