package com.studymatch.services;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.UnavailableSlotDTO;
import com.studymatch.events.SlotsMarkedEvent;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.Teacher;
import com.studymatch.models.UnavailableSlot;
import com.studymatch.repositories.UnavailableSlotRepository;

@Service
public class UnavailableSlotService {

  private static final Comparator<UnavailableSlot> GRID_ORDER = Comparator.comparing(UnavailableSlot::getDay)
      .thenComparing(UnavailableSlot::getStart);

  private final UnavailableSlotRepository unavailableSlotRepository;
  private final TeacherService teacherService;
  private final AcademicYearService academicYearService;
  private final ApplicationEventPublisher eventPublisher;

  public UnavailableSlotService(UnavailableSlotRepository unavailableSlotRepository, TeacherService teacherService,
      AcademicYearService academicYearService, ApplicationEventPublisher eventPublisher) {
    this.unavailableSlotRepository = unavailableSlotRepository;
    this.teacherService = teacherService;
    this.academicYearService = academicYearService;
    this.eventPublisher = eventPublisher;
  }

  // the current year's slots by day and time. none marked, or no year yet, means available all week
  public List<UnavailableSlot> listCurrent(Long teacherNumber) {
    return academicYearService.findCurrent()
        .map(year -> sorted(unavailableSlotRepository.findByTeacher_NumberAndAcademicYear(teacherNumber, year)))
        .orElse(List.of());
  }

  // the teacher saves the whole grid at once. the same slot twice counts once, and every slot is checked
  // before the old ones go, so one bad slot changes nothing
  @Transactional
  public List<UnavailableSlot> replaceCurrent(Long teacherNumber, Collection<UnavailableSlotDTO> slots) {
    Teacher teacher = teacherService.getLockedTeacher(teacherNumber);
    AcademicYear year = academicYearService.findCurrent()
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NO_CURRENT_ACADEMIC_YEAR));
    List<UnavailableSlot> newSlots = slots.stream().distinct()
        .map(slot -> new UnavailableSlot(teacher, year, slot.day(), slot.start()))
        .toList();

    List<UnavailableSlot> old = unavailableSlotRepository.findByTeacher_NumberAndAcademicYear(teacherNumber, year);
    List<UnavailableSlotDTO> added = added(old, slots);

    unavailableSlotRepository.deleteByTeacherAndYear(teacherNumber, year);
    List<UnavailableSlot> saved = sorted(unavailableSlotRepository.saveAll(newSlots));
    if (!added.isEmpty()) {
      eventPublisher.publishEvent(new SlotsMarkedEvent(teacher, year, added));
    }
    return saved;
  }

  // every teacher's slots of a year, for the timetable
  @Transactional(readOnly = true)
  public List<UnavailableSlot> listOfYear(AcademicYear year) {
    return unavailableSlotRepository.findByAcademicYear(year);
  }

  // the ones the teacher hadn't saved yet, the ones Move a Class (#349) asks about
  @Transactional(readOnly = true)
  public List<UnavailableSlotDTO> notSavedYet(Long teacherNumber, Collection<UnavailableSlotDTO> slots) {
    return academicYearService.findCurrent()
        .map(year -> added(unavailableSlotRepository.findByTeacher_NumberAndAcademicYear(teacherNumber, year), slots))
        .orElse(List.copyOf(slots));
  }

  private static List<UnavailableSlotDTO> added(List<UnavailableSlot> saved, Collection<UnavailableSlotDTO> slots) {
    return slots.stream().distinct()
        .filter(slot -> saved.stream()
            .noneMatch(old -> old.getDay().equals(slot.day()) && old.getStart().equals(slot.start())))
        .toList();
  }

  private static List<UnavailableSlot> sorted(List<UnavailableSlot> slots) {
    return slots.stream().sorted(GRID_ORDER).toList();
  }

}
