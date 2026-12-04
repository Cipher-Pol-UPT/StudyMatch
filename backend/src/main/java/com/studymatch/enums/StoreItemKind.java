package com.studymatch.enums;

// what a store item is (#550). A student wears one of each kind at a time, except stickers, which are sent in chats
public enum StoreItemKind {

  // an animated frame around the profile picture
  FRAME,
  // a glow, sparkles or particles on the profile picture
  PICTURE_EFFECT,
  // the name's colours, on the profile and in chats
  NAME_GRADIENT,
  // one sticker or a pack of them, to send in chats
  STICKER,
  // the student pass's look
  PASS_SKIN,
  // a title under the name
  TITLE,
  // what plays when someone opens the profile
  OPENING_EFFECT;

  public boolean isWearable() {
    return this != STICKER;
  }

}
