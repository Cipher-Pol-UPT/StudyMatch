package com.studymatch.services;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.AssignmentResponseDTO;
import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.CreateAssignmentRequestDTO;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.Assignment;
import com.studymatch.models.GroupingRule;
import com.studymatch.models.SubjectEdition;
import com.studymatch.repositories.AssignmentRepository;

@Service
public class AssignmentService {

  // in the order they happen
  private static final Comparator<Assignment> IN_ORDER = Comparator.comparing(Assignment::getDate)
      .thenComparing(Assignment::getName);

  private final AssignmentRepository assignmentRepository;
  private final SubjectEditionService subjectEditionService;
  private final EnrolmentService enrolmentService;

  public AssignmentService(AssignmentRepository assignmentRepository, SubjectEditionService subjectEditionService,
      EnrolmentService enrolmentService) {
    this.assignmentRepository = assignmentRepository;
    this.subjectEditionService = subjectEditionService;
    this.enrolmentService = enrolmentService;
  }

  // sizes and "only projects can be group work" are refused by the models themselves
  @Transactional
  public AssignmentResponseDTO createAssignment(Long subjectEditionId, CreateAssignmentRequestDTO request) {
    // locked so two teachers adding at the same time can't both take the same name or remaining weight
    SubjectEdition edition = subjectEditionService.getLockedEdition(subjectEditionId);
    String name = request.name().trim();
    if (assignmentRepository.existsBySubjectEditionAndNameIgnoreCase(edition, name)) {
      throw new StudyMatchException(ErrorCode.ASSIGNMENT_ALREADY_EXISTS);
    }
    BigDecimal remaining = BigDecimal.ONE.subtract(assignmentRepository.sumWeightBySubjectEdition(edition));
    if (request.weightFraction().compareTo(remaining) > 0) {
      throw new StudyMatchException(ErrorCode.ASSIGNMENT_WEIGHT_EXCEEDED,
          Map.of("remaining", remaining.movePointRight(2).intValue()));
    }

    CreateAssignmentRequestDTO.Grouping grouping = request.grouping();
    GroupingRule rule = grouping == null ? null
        : new GroupingRule(grouping.minSize(), grouping.optimalSize(), grouping.maxSize(), grouping.sameClass());
    Assignment assignment = new Assignment(edition, name, request.type(), request.date(),
        request.weightFraction(), rule);

    // after the assignment so an exam with grouping fails before looking up any student
    if (grouping != null) {
      for (CreateAssignmentRequestDTO.Separation pair : grouping.separationsOrEmpty()) {
        rule.addSeparation(enrolmentService.getEnrolledStudent(subjectEditionId, pair.firstStudent()),
            enrolmentService.getEnrolledStudent(subjectEditionId, pair.secondStudent()));
      }
    }
    return AssignmentResponseDTO.from(assignmentRepository.save(assignment));
  }

  // edit groups (#62): the sizes and separations the page warns about, read here so the separations load
  @Transactional(readOnly = true)
  public AssignmentResponseDTO viewAssignment(Long subjectEditionId, Long assignmentId) {
    return AssignmentResponseDTO.from(getAssignment(subjectEditionId, assignmentId));
  }

  // one of another edition counts as not found
  public Assignment getAssignment(Long subjectEditionId, Long assignmentId) {
    return assignmentRepository.findByIdAndSubjectEditionId(assignmentId, subjectEditionId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // the same, locked until the transaction ends, for changes that can't run twice at once
  public Assignment getLockedAssignment(Long subjectEditionId, Long assignmentId) {
    return assignmentRepository.findLockedByIdAndSubjectEditionId(assignmentId, subjectEditionId)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

  // in the order they happen, the grade sheet's columns
  public List<Assignment> listAssignments(SubjectEdition edition) {
    return assignmentRepository.findBySubjectEdition(edition).stream().sorted(IN_ORDER).toList();
  }

  // my grades: each edition's assignments by edition id, in the same order, editions without any left out
  public Map<Long, List<Assignment>> listAssignments(Collection<SubjectEdition> editions) {
    if (editions.isEmpty()) {
      return Map.of();
    }
    return assignmentRepository.findBySubjectEditionIn(editions).stream()
        .sorted(IN_ORDER)
        .collect(Collectors.groupingBy(assignment -> assignment.getSubjectEdition().getId()));
  }

  // hasFullWeight for assignments already loaded
  public static boolean hasFullWeight(List<Assignment> assignments) {
    return assignments.stream().map(Assignment::getWeight).reduce(BigDecimal.ZERO, BigDecimal::add)
        .compareTo(BigDecimal.ONE) == 0;
  }

  // just how many, without loading them
  public long countAssignments(SubjectEdition edition) {
    return assignmentRepository.countBySubjectEdition(edition);
  }

  // final grades only make sense once the weights add up to 100%
  public boolean hasFullWeight(SubjectEdition edition) {
    return assignmentRepository.sumWeightBySubjectEdition(edition).compareTo(BigDecimal.ONE) == 0;
  }

  // the calendar: the editions' assignments dated in the period, as all-day events
  @Transactional(readOnly = true)
  public List<CalendarEventDTO> calendarOf(Collection<SubjectEdition> editions, CalendarQueryDTO query) {
    if (editions.isEmpty()) {
      return List.of();
    }
    return assignmentRepository.findOfEditionsBetween(editions, query.from(), query.to()).stream()
        .map(CalendarEventDTO::from)
        .toList();
  }

}
