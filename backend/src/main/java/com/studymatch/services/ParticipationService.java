package com.studymatch.services;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.enums.Achievement;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Participation;
import com.studymatch.repositories.ParticipationRepository;

@Service
public class ParticipationService {

  private final ParticipationRepository participationRepository;

  public ParticipationService(ParticipationRepository participationRepository) {
    this.participationRepository = participationRepository;
  }

  // a room that doesn't exist gives the same answer, the student wasn't in it either way
  public Participation getParticipation(Long studyRoomId, Long studentNumber) {
    return participationRepository.findByStudyRoom_IdAndStudent_Number(studyRoomId, studentNumber)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_A_PARTICIPANT));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public List<Participation> findDueMissionBookings(LocalDateTime now) {
    return participationRepository.findDueMissionBookings(now);
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void finishMissionBooking(Long id) {
    participationRepository.finishMissionBooking(id);
  }

  // achievements: different students who attended the tutor's rooms that count
  public long countStudentsTutored(Long tutorNumber) {
    return participationRepository.countStudentsTutored(tutorNumber, Achievement.MIN_ATTENDEES);
  }

}
