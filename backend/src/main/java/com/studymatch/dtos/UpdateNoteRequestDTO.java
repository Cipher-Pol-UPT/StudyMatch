package com.studymatch.dtos;

import com.studymatch.enums.NoteColour;
import com.studymatch.validation.PlainText;

// only what's sent changes. a move sends x and y together
public record UpdateNoteRequestDTO(@PlainText(multiline = true) String text, NoteColour colour, Double x, Double y) {
}
