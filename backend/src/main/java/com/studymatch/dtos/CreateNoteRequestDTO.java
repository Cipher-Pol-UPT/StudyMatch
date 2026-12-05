package com.studymatch.dtos;

import com.studymatch.enums.NoteColour;
import com.studymatch.validation.PlainText;

import jakarta.validation.constraints.NotNull;

// the text can be empty, the note checks its length and position
public record CreateNoteRequestDTO(@PlainText(multiline = true) String text, @NotNull NoteColour colour,
    @NotNull Double x, @NotNull Double y) {
}
