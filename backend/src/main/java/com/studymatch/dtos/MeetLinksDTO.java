package com.studymatch.dtos;

// create StudyRoom (#681): whether the server can make the Meet link, so the form only offers it then
public record MeetLinksDTO(boolean automatic) {
}
