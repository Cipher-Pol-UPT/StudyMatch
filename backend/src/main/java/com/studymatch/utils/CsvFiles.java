package com.studymatch.utils;

import java.io.IOException;
import java.io.StringReader;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.commons.csv.DuplicateHeaderMode;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.validation.PlainTexts;

// the reading every CSV import shares, what a line means is up to each reader
public final class CsvFiles {

  public static final int MAX_ROWS = 200;

  // the rows are far below this, the app's own limit is for attachments
  public static final int MAX_BYTES = 1024 * 1024;

  // the invisible mark Excel puts at the start of UTF-8 files
  private static final String BOM = "\uFEFF";

  // a line with nothing on it, Excel writes empty rows as ",,,"
  private static final Pattern EMPTY_LINE = Pattern.compile("[ \\t,;]*\\r?\\n");

  // row is the line in the spreadsheet (the header is row 1)
  public record Line(int row, CSVRecord record) {
  }

  private CsvFiles() {
  }

  // starts with the BOM so Excel opens (and saves) it as UTF-8
  public static String template(List<String> columns) {
    return BOM + String.join(",", columns) + "\r\n";
  }

  public static List<Line> read(byte[] file, List<String> columns) {
    return read(file, columns, MAX_ROWS);
  }

  public static List<Line> read(byte[] file, List<String> columns, int maxRows) {
    if (file.length > MAX_BYTES) {
      throw new StudyMatchException(ErrorCode.FILE_TOO_LARGE);
    }
    String text = decodeUtf8(file);
    if (text.startsWith(BOM)) {
      text = text.substring(1); // otherwise the first column would be read as BOM + its name
    }
    if (text.isBlank()) {
      throw new StudyMatchException(ErrorCode.CSV_EMPTY);
    }

    // empty lines above the header would be read as the header, dropped but still counted for the row numbers
    int headerRow = 1;
    Matcher emptyLine;
    while ((emptyLine = EMPTY_LINE.matcher(text)).lookingAt()) {
      text = text.substring(emptyLine.end());
      headerRow++;
    }

    CSVFormat format = CSVFormat.DEFAULT.builder()
        .setDelimiter(guessDelimiter(text))
        .setHeader()
        .setSkipHeaderRecord(true)
        .setIgnoreHeaderCase(true)
        .setDuplicateHeaderMode(DuplicateHeaderMode.DISALLOW) // two "name" columns, which one is right?
        // no setTrim: it would take a tab or a NUL off the edge of a name before @PlainText sees it (#620),
        // value() takes only the spaces off instead
        .setIgnoreEmptyLines(false) // still skipped below, but counted so the row numbers match the spreadsheet
        .get();

    List<Line> lines = new ArrayList<>();
    try (CSVParser parser = CSVParser.parse(new StringReader(text), format)) {
      checkColumns(parser.getHeaderNames(), columns);

      int row = headerRow;
      for (CSVRecord record : parser) {
        row++;
        if (isBlank(record)) {
          continue; // Excel likes to leave empty ",,," lines at the end
        }
        if (lines.size() == maxRows) {
          throw new StudyMatchException(ErrorCode.CSV_TOO_MANY_ROWS, Map.of("max", maxRows));
        }
        lines.add(new Line(row, record));
      }
    } catch (IOException | UncheckedIOException | IllegalArgumentException | IllegalStateException e) {
      // unclosed quotes, repeated column names...
      throw new StudyMatchException(ErrorCode.CSV_INVALID);
    }

    if (lines.isEmpty()) {
      throw new StudyMatchException(ErrorCode.CSV_EMPTY);
    }
    return lines;
  }

  // a short line just has nothing in its last columns. the spaces around the cell go, a control character stays so
  // the validation can refuse it, and a header with spaces around it (" name ") still counts as that column
  public static String value(CSVRecord record, String column) {
    String header = record.getParser().getHeaderNames().stream()
        .filter(name -> PlainTexts.strip(name).equalsIgnoreCase(column))
        .findFirst()
        .orElse(column);
    return record.isSet(header) ? PlainTexts.strip(record.get(header)) : "";
  }

  // strict on purpose: Excel's plain "CSV" isn't UTF-8 and would turn João into JoÃ£o without anyone noticing
  private static String decodeUtf8(byte[] file) {
    try {
      return StandardCharsets.UTF_8.newDecoder()
          .onMalformedInput(CodingErrorAction.REPORT)
          .onUnmappableCharacter(CodingErrorAction.REPORT)
          .decode(ByteBuffer.wrap(file))
          .toString();
    } catch (CharacterCodingException e) {
      throw new StudyMatchException(ErrorCode.CSV_WRONG_ENCODING);
    }
  }

  // Excel in Portuguese saves with ; instead of ,
  private static char guessDelimiter(String text) {
    String header = text.lines().findFirst().orElse("");
    long semicolons = header.chars().filter(c -> c == ';').count();
    long commas = header.chars().filter(c -> c == ',').count();
    return semicolons > commas ? ';' : ',';
  }

  private static void checkColumns(List<String> headerNames, List<String> columns) {
    List<String> names = headerNames.stream().map(name -> PlainTexts.strip(name).toLowerCase(Locale.ROOT)).toList();
    // "name" and " name" are the same column, the parser only sees them as different
    if (names.stream().distinct().count() < names.size()) {
      throw new StudyMatchException(ErrorCode.CSV_INVALID);
    }
    List<String> missing = columns.stream()
        .filter(column -> !names.contains(column.toLowerCase(Locale.ROOT)))
        .toList();
    if (!missing.isEmpty()) {
      throw new StudyMatchException(ErrorCode.CSV_MISSING_COLUMNS, Map.of("columns", String.join(", ", missing)));
    }
  }

  private static boolean isBlank(CSVRecord record) {
    return record.stream().allMatch(String::isBlank);
  }

}
