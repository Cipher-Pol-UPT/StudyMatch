package com.studymatch.validation;

// the DTOs tidy what was typed before it's validated. trim() and strip() would also remove a tab, a line break or a
// NUL at either end, and @PlainText would never see it (#620). these take off the spaces around it and leave a
// control character where it is, so the validation refuses it
public final class PlainTexts {

  private PlainTexts() {
  }

  // for a @PlainText name: spaces around it go, a control character at either end stays
  public static String strip(String text) {
    return strip(text, false);
  }

  // for @PlainText(multiline = true): line breaks and tabs around it go too, since they're allowed in it anyway
  public static String stripMultiline(String text) {
    return strip(text, true);
  }

  private static String strip(String text, boolean multiline) {
    int start = 0;
    int end = text.length();
    while (start < end && removable(text.charAt(start), multiline)) {
      start++;
    }
    while (end > start && removable(text.charAt(end - 1), multiline)) {
      end--;
    }
    return text.substring(start, end);
  }

  private static boolean removable(char c, boolean multiline) {
    if (Character.getType(c) == Character.CONTROL) {
      return multiline && (c == '\n' || c == '\r' || c == '\t');
    }
    return Character.isWhitespace(c);
  }

}
