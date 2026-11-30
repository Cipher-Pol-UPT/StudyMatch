package com.studymatch.dtos;

// subscribe to my calendar (#454). only the hash is kept, so url is only there right after a new link is made
public record CalendarSubscriptionDTO(boolean subscribed, String url) {
}
