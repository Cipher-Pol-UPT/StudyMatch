package com.studymatch.utils;

import java.util.Locale;
import java.util.Map;

public final class ExportLocales {

  public static final String SUPPORTED_LANGUAGES = "en|pt|es|fr|de|it|nl";

  private static final Map<String, Locale> LOCALES = Map.of(
      "en", Locale.UK,
      "pt", Locale.forLanguageTag("pt-PT"),
      "es", Locale.forLanguageTag("es-ES"),
      "fr", Locale.FRANCE,
      "de", Locale.GERMANY,
      "it", Locale.ITALY,
      "nl", Locale.forLanguageTag("nl-NL"));

  private ExportLocales() {
  }

  public static Locale forLanguage(String language) {
    return language == null ? Locale.UK : LOCALES.getOrDefault(language, Locale.UK);
  }
}
