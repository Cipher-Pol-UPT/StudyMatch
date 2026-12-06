package com.studymatch.utils;

// create StudyRoom: the Meet link the server makes when the tutor doesn't paste one, tests swap it for a fake
public interface MeetLinkGenerator {

  // throws MEET_LINK_UNAVAILABLE when Google isn't set up, can't be reached or says no
  String createLink();

  // whether the server has what it needs to try, so the form only offers it then (#681). Says nothing about
  // whether Google will answer
  boolean isSetUp();

}
