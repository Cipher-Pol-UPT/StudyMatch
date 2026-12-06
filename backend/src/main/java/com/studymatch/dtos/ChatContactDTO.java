package com.studymatch.dtos;

import java.util.Map;

import com.studymatch.enums.Role;
import com.studymatch.enums.StoreItemKind;
import com.studymatch.models.User;

// someone you can message, a row of the new message search. Every name a chat shows is one of these, so developer
// (#545) goes everywhere with it: the chat list, the header, members, authors, mentions, reactions and typing. So does
// wearing, the store items they wear by kind (#550), empty for anyone who isn't a student
public record ChatContactDTO(Long number, String name, Role role, boolean developer,
    Map<StoreItemKind, String> wearing) {

  public static ChatContactDTO from(User user) {
    return new ChatContactDTO(user.getNumber(), user.getName(), user.getRole(), user.isDeveloper(),
        user.getWearing());
  }

}
