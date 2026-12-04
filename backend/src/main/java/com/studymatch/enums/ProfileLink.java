package com.studymatch.enums;

import java.net.URI;
import java.net.URISyntaxException;
import java.text.Normalizer;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// the links a profile can show (#547). Each one checks and tidies its own value, as close to the platform's own
// username rules as a pattern gets; the website is any https URL and Spotify a track, artist, album or playlist
public enum ProfileLink {

  // 1 to 30 letters, digits, periods and underscores, no period at either end or two in a row
  INSTAGRAM("(?!\\.)(?!.*\\.\\.)(?!.*\\.$)[A-Za-z0-9._]{1,30}"),
  // 1 to 15 letters, digits and underscores (new accounts need 4, older ones can be shorter)
  X("[A-Za-z0-9_]{1,15}"),
  // the custom part of linkedin.com/in/: 3 to 100 letters, digits and hyphens
  LINKEDIN("[A-Za-z0-9-]{3,100}"),
  // 1 to 39 letters, digits and single hyphens, no hyphen at either end
  GITHUB("[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}"),
  // 2 to 32 lowercase letters, digits, underscores and periods, no two periods in a row
  DISCORD("(?!.*\\.\\.)[a-z0-9_.]{2,32}") {
    @Override
    String tidy(String username) {
      return username.toLowerCase(Locale.ROOT);
    }
  },
  // 2 to 24 letters, digits, underscores and periods, no period at the end
  TIKTOK("(?!.*\\.$)[A-Za-z0-9_.]{2,24}"),
  // a handle: letters in any language, digits, underscores, hyphens, periods and middle dots, starting and ending
  // with a letter or digit. 3 to 30 long, but shorter in some scripts, see youtubeLengthFits
  YOUTUBE("[\\p{L}\\p{M}0-9](?:[\\p{L}\\p{M}0-9_.\\-\u00B7]*[\\p{L}\\p{M}0-9])?") {
    // the composed form first, so an accent typed as its own character counts once
    @Override
    String tidy(String username) {
      return Normalizer.normalize(username, Normalizer.Form.NFC);
    }

    @Override
    public String check(String value) {
      String handle = super.check(value);
      if (!youtubeLengthFits(handle)) {
        throw new StudyMatchException(ErrorCode.INVALID_PROFILE_USERNAME, Map.of("link", name()));
      }
      return handle;
    }
  },
  // 4 to 25 letters, digits and underscores, not starting with an underscore
  TWITCH("[A-Za-z0-9][A-Za-z0-9_]{3,24}"),
  // 5 to 50 letters, digits and periods
  FACEBOOK("[A-Za-z0-9.]{5,50}"),
  // 3 to 20 letters, digits, underscores and hyphens
  REDDIT("[A-Za-z0-9_-]{3,20}"),
  // the custom part of steamcommunity.com/id/: 2 to 32 letters, digits, underscores and hyphens
  STEAM("[A-Za-z0-9_-]{2,32}"),
  // a gamertag: up to 15 letters, digits and single spaces starting with a letter, and the #1234 suffix new ones get
  XBOX("[A-Za-z](?:[A-Za-z0-9]| (?=[A-Za-z0-9])){0,14}(?:#[0-9]{1,4})?"),
  // an online id: 3 to 16 letters, digits, hyphens and underscores, starting with a letter
  PLAYSTATION("[A-Za-z][A-Za-z0-9_-]{2,15}"),
  WEBSITE(null) {
    @Override
    public String check(String value) {
      URI uri = parse(value, ErrorCode.INVALID_WEBSITE);
      // without a scheme it's not an address yet ("example.com"), with another one it's just not https
      if (uri.getScheme() == null) {
        throw new StudyMatchException(ErrorCode.INVALID_WEBSITE);
      }
      if (!"https".equalsIgnoreCase(uri.getScheme())) {
        throw new StudyMatchException(ErrorCode.WEBSITE_NOT_HTTPS);
      }
      // a host with a dot, no user:password@ in front of it
      if (uri.getHost() == null || !uri.getHost().contains(".") || uri.getRawUserInfo() != null) {
        throw new StudyMatchException(ErrorCode.INVALID_WEBSITE);
      }
      return value.strip();
    }
  },
  SPOTIFY(null) {
    @Override
    public String check(String value) {
      URI uri = parse(value, ErrorCode.INVALID_SPOTIFY_LINK);
      Matcher path = SPOTIFY_PATH.matcher(uri.getRawPath() == null ? "" : uri.getRawPath());
      if (!"https".equalsIgnoreCase(uri.getScheme()) || !"open.spotify.com".equalsIgnoreCase(uri.getHost())
          || uri.getPort() != -1 || uri.getRawUserInfo() != null || !path.matches()) {
        throw new StudyMatchException(ErrorCode.INVALID_SPOTIFY_LINK);
      }
      // the same item always saves the same, without the sharer's ?si= or the /intl-pt/ the app adds
      return "https://open.spotify.com/" + path.group("kind") + "/" + path.group("id");
    }
  };

  // longest value kept, enough for any website a profile needs
  public static final int MAX_LENGTH = 500;

  // /track/<id>, /artist/<id>, /album/<id> or /playlist/<id>, maybe after a language part like /intl-pt
  private static final Pattern SPOTIFY_PATH = Pattern.compile(
      "(?:/intl-[a-z]{2}(?:-[A-Za-z]{2})?)?/(?<kind>track|artist|album|playlist)/(?<id>[A-Za-z0-9]{22})/?");

  // YouTube's length limits by script: Han and Hangul 1 to 10, Ethiopic, Hiragana and Katakana 2 to 20
  private static final Set<Character.UnicodeScript> UP_TO_10 = EnumSet.of(Character.UnicodeScript.HAN,
      Character.UnicodeScript.HANGUL);
  private static final Set<Character.UnicodeScript> UP_TO_20 = EnumSet.of(Character.UnicodeScript.HAN,
      Character.UnicodeScript.ETHIOPIC, Character.UnicodeScript.HIRAGANA, Character.UnicodeScript.KATAKANA);
  private static final Set<Character.UnicodeScript> SHARED = EnumSet.of(Character.UnicodeScript.COMMON,
      Character.UnicodeScript.INHERITED);

  private final Pattern username;

  ProfileLink(String username) {
    this.username = username == null ? null : Pattern.compile(username);
  }

  // the value to save, trimmed and without the @ people type before a username, or INVALID_PROFILE_USERNAME
  public String check(String value) {
    String trimmed = value.strip();
    String withoutAt = trimmed.startsWith("@") ? trimmed.substring(1) : trimmed;
    String tidied = tidy(withoutAt);
    if (!username.matcher(tidied).matches()) {
      throw new StudyMatchException(ErrorCode.INVALID_PROFILE_USERNAME, Map.of("link", name()));
    }
    return tidied;
  }

  // what a platform changes before checking, nothing by default
  String tidy(String username) {
    return username;
  }

  // counted in characters as people see them, after composing. The script comes from the letters, digits and
  // separators don't change it, and neither do letters shared between scripts, like the long vowel mark in カー.
  // Japanese mixing Han with kana gets 2 to 20; YouTube doesn't publish the limits for other mixes, so those get the
  // usual 3 to 30
  private static boolean youtubeLengthFits(String handle) {
    Set<Character.UnicodeScript> scripts = handle.codePoints().filter(Character::isLetter)
        .mapToObj(Character.UnicodeScript::of).filter(script -> !SHARED.contains(script))
        .collect(Collectors.toSet());
    int length = handle.codePointCount(0, handle.length());
    if (!scripts.isEmpty() && UP_TO_10.containsAll(scripts)) {
      return length <= 10;
    }
    if (!scripts.isEmpty() && UP_TO_20.containsAll(scripts)) {
      return length >= 2 && length <= 20;
    }
    return length >= 3 && length <= 30;
  }

  private static URI parse(String value, ErrorCode invalid) {
    if (value.length() > MAX_LENGTH) {
      throw new StudyMatchException(invalid);
    }
    try {
      return new URI(value.strip());
    } catch (URISyntaxException e) {
      throw new StudyMatchException(invalid);
    }
  }

}
