package com.studymatch.utils;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;
import org.springframework.stereotype.Component;

// export groups: one line per student, the same columns Import Groups reads
@Component
public class GroupCsvWriter {

  public static final List<String> COLUMNS = List.of("groupNumber", "studentNumber", "name", "institutionalEmail");

  private static final String FORMULA_STARTS = "=+-@\t\r";

  // only what the file shows, never the statute (GR7)
  public record Row(int groupNumber, Long studentNumber, String name, String institutionalEmail) {
  }

  // after the template's BOM and header, so Excel opens it as UTF-8 like the import templates
  public byte[] write(List<Row> rows) {
    StringBuilder out = new StringBuilder(CsvFiles.template(COLUMNS));
    try (CSVPrinter printer = new CSVPrinter(out, CSVFormat.DEFAULT)) {
      for (Row row : rows) {
        printer.printRecord(row.groupNumber(), row.studentNumber(), textCell(row.name()),
            row.institutionalEmail() == null ? "" : textCell(row.institutionalEmail()));
      }
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
    return out.toString().getBytes(StandardCharsets.UTF_8);
  }

  // a text that starts like a formula would run when the teacher opens the file in Excel or LibreOffice, a ' in
  // front makes them show it as text. the import never reads the name or email, so it doesn't need taking off
  private static String textCell(String text) {
    return !text.isEmpty() && FORMULA_STARTS.indexOf(text.charAt(0)) >= 0 ? "'" + text : text;
  }

}
