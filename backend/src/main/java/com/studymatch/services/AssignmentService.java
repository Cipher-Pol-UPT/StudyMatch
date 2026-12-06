package com.studymatch.services;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
    checkWeight(request, assignmentRepository.sumWeightBySubjectEdition(edition));

    GroupingRule rule = ruleOf(request.grouping());
    Assignment assignment = new Assignment(edition, name, request.type(), request.date(),
        request.weightFraction(), rule);
    // after the assignment so an exam with grouping fails before looking up any student
    addSeparations(subjectEditionId, request.grouping(), rule);
    return AssignmentResponseDTO.from(assignmentRepository.save(assignment));
  }

  // edit: the same checks as adding it, with the assignment itself left out of the name and the weight
  @Transactional
  public AssignmentResponseDTO updateAssignment(Long subjectEditionId, Long assignmentId,
      CreateAssignmentRequestDTO request) {
    SubjectEdition edition = subjectEditionService.getLockedEdition(subjectEditionId);
    Assignment assignment = getUnusedAssignment(subjectEditionId, assignmentId);
    String name = request.name().trim();
    if (assignmentRepository.existsBySubjectEditionAndNameIgnoreCaseAndIdNot(edition, name, assignmentId)) {
      throw new StudyMatchException(ErrorCode.ASSIGNMENT_ALREADY_EXISTS);
    }
    checkWeight(request, assignmentRepository.sumWeightBySubjectEditionExcept(edition, assignmentId));

    GroupingRule rule = ruleOf(request.grouping());
    assignment.update(name, request.type(), request.date(), request.weightFraction(), rule);
    addSeparations(subjectEditionId, request.grouping(), rule);
    return AssignmentResponseDTO.from(assignmentRepository.save(assignment));
  }

  @Transactional
  public void deleteAssignment(Long subjectEditionId, Long assignmentId) {
    // the edition first, like grading, so a grade being saved can't slip in after the check
    subjectEditionService.getLockedEdition(subjectEditionId);
    assignmentRepository.delete(getUnusedAssignment(subjectEditionId, assignmentId));
  }

  // locked so groups can't be generated while it's being changed; graded, grouped or scheduled is too late
  private Assignment getUnusedAssignment(Long subjectEditionId, Long assignmentId) {
    Assignment assignment = getLockedAssignment(subjectEditionId, assignmentId);
    if (assignmentRepository.isInUse(assignment)) {
      throw new StudyMatchException(ErrorCode.ASSIGNMENT_IN_USE);
    }
    return assignment;
  }

  // the weights can't go over 100%, the error says how much is left
  private static void checkWeight(CreateAssignmentRequestDTO request, BigDecimal taken) {
    BigDecimal remaining = BigDecimal.ONE.subtract(taken);
    if (request.weightFraction().compareTo(remaining) > 0) {
      throw new StudyMatchException(ErrorCode.ASSIGNMENT_WEIGHT_EXCEEDED,
          Map.of("remaining", remaining.movePointRight(2).intValue()));
    }
  }

  private static GroupingRule ruleOf(CreateAssignmentRequestDTO.Grouping grouping) {
    return grouping == null ? null
        : new GroupingRule(grouping.minSize(), grouping.optimalSize(), grouping.maxSize(), grouping.sameClass());
  }

  private void addSeparations(Long subjectEditionId, CreateAssignmentRequestDTO.Grouping grouping,
      GroupingRule rule) {
    if (grouping == null) {
      return;
    }
    for (CreateAssignmentRequestDTO.Separation pair : grouping.separationsOrEmpty()) {
      rule.addSeparation(enrolmentService.getEnrolledStudent(subjectEditionId, pair.firstStudent()),
          enrolmentService.getEnrolledStudent(subjectEditionId, pair.secondStudent()));
    }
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

  // the grade sheet: the ids of the ones edit and delete would refuse
  public Set<Long> listInUseIds(SubjectEdition edition) {
    return assignmentRepository.findInUseIds(edition);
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
