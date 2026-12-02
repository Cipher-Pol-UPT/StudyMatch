package com.studymatch.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.EnrolmentRecordDTO;
import com.studymatch.dtos.GradeResponseDTO;
import com.studymatch.dtos.GradeSheetDTO;
import com.studymatch.dtos.MyEditionGradesDTO;
import com.studymatch.enums.NotificationTarget;
import com.studymatch.enums.NotificationType;
import com.studymatch.models.Assignment;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Grade;
import com.studymatch.models.SubjectEdition;
import com.studymatch.repositories.GradeRepository;

@Service
public class GradeService {

  private final GradeRepository gradeRepository;
  private final SubjectEditionService subjectEditionService;
  private final AssignmentService assignmentService;
  private final EnrolmentService enrolmentService;
  private final NotificationService notificationService;

  public GradeService(GradeRepository gradeRepository, SubjectEditionService subjectEditionService,
      AssignmentService assignmentService, EnrolmentService enrolmentService,
      NotificationService notificationService) {
    this.gradeRepository = gradeRepository;
    this.subjectEditionService = subjectEditionService;
    this.assignmentService = assignmentService;
    this.enrolmentService = enrolmentService;
    this.notificationService = notificationService;
  }

  // grade sheet: all the edition's grades in one query instead of one per student. the assignments and enrolments
  // (with their students and classes) come first, so the grades find them loaded and don't fetch each one
  @Transactional(readOnly = true)
  public GradeSheetDTO getGradeSheet(Long subjectEditionId) {
    SubjectEdition edition = subjectEditionService.getEdition(subjectEditionId);
    Set<Long> inUse = assignmentService.listInUseIds(edition);
    List<GradeSheetDTO.Column> columns = assignmentService.listAssignments(edition).stream()
        .map(assignment -> GradeSheetDTO.Column.from(assignment, inUse.contains(assignment.getId())))
        .toList();
    List<Enrolment> enrolments = enrolmentService.listEnrolments(subjectEditionId);
    Map<Long, List<Grade>> gradesByEnrolment = gradeRepository.findByEnrolment_SubjectEditionId(subjectEditionId)
        .stream()
        .collect(Collectors.groupingBy(grade -> grade.getEnrolment().getId()));

    List<GradeSheetDTO.Row> rows = enrolments.stream()
        .map(enrolment -> GradeSheetDTO.Row.from(enrolment,
            gradesByEnrolment.getOrDefault(enrolment.getId(), List.of())))
        .toList();
    return new GradeSheetDTO(columns, rows, assignmentService.hasFullWeight(edition));
  }

  // view my grades: every edition the student was in, newest year first. three selects whatever the number of
  // subjects: the enrolments, all their assignments and all the student's grades
  @Transactional(readOnly = true)
  public List<MyEditionGradesDTO> listMyGrades(Long studentNumber) {
    List<Enrolment> enrolments = enrolmentService.listMyEnrolments(studentNumber);
    Map<Long, List<Assignment>> assignmentsByEdition = assignmentService.listAssignments(
        enrolments.stream().map(Enrolment::getSubjectEdition).toList());
    Map<Long, Map<Long, Double>> gradesByEnrolment = gradeRepository.findByEnrolment_Student_Number(studentNumber)
        .stream()
        .collect(Collectors.groupingBy(grade -> grade.getEnrolment().getId(),
            Collectors.toMap(grade -> grade.getAssignment().getId(), Grade::getValue)));

    return enrolments.stream()
        .map(enrolment -> myGrades(enrolment,
            assignmentsByEdition.getOrDefault(enrolment.getSubjectEdition().getId(), List.of()),
            gradesByEnrolment.getOrDefault(enrolment.getId(), Map.of())))
        .sorted(Comparator.comparing(MyEditionGradesDTO::subject, EnrolmentRecordDTO.NEWEST_FIRST))
        .toList();
  }

  // view my grades, one subject: never someone else's, an edition the student wasn't in is NOT_FOUND
  @Transactional(readOnly = true)
  public MyEditionGradesDTO getMyGrades(Long subjectEditionId, Long studentNumber) {
    Enrolment enrolment = enrolmentService.getMyEnrolment(subjectEditionId, studentNumber);
    Map<Long, Double> grades = gradeRepository.findByEnrolment(enrolment).stream()
        .collect(Collectors.toMap(grade -> grade.getAssignment().getId(), Grade::getValue));
    return myGrades(enrolment, assignmentService.listAssignments(enrolment.getSubjectEdition()), grades);
  }

  private static MyEditionGradesDTO myGrades(Enrolment enrolment, List<Assignment> assignments,
      Map<Long, Double> grades) {
    return MyEditionGradesDTO.from(enrolment, assignments, grades, AssignmentService.hasFullWeight(assignments));
  }

  // grade student: the first grade and a change are the same call
  @Transactional
  public GradeResponseDTO gradeStudent(Long subjectEditionId, Long assignmentId, Long studentNumber,
      BigDecimal value) {
    // locked so two grades for the same student at once can't both miss the final grade
    SubjectEdition edition = subjectEditionService.getLockedEdition(subjectEditionId);
    Assignment assignment = assignmentService.getAssignment(subjectEditionId, assignmentId);
    Enrolment enrolment = enrolmentService.getEnrolment(subjectEditionId, studentNumber);

    Optional<Grade> previous = gradeRepository.findByEnrolmentAndAssignment(enrolment, assignment);
    Double valueBefore = previous.map(Grade::getValue).orElse(null);
    Integer finalBefore = enrolment.getFinalGrade();
    Grade grade = previous
        .map(existing -> {
          existing.setValue(value.doubleValue());
          return existing;
        })
        .orElseGet(() -> new Grade(enrolment, assignment, value.doubleValue()));
    gradeRepository.save(grade);

    // a student can only have one grade per assignment, so same count = all graded.
    // otherwise an old final grade goes, it no longer matches the grades
    List<Grade> grades = gradeRepository.findByEnrolment(enrolment);
    boolean weightsComplete = assignmentService.hasFullWeight(edition);
    if (weightsComplete && grades.size() == assignmentService.countAssignments(edition)) {
      enrolment.setFinalGrade(finalGrade(grades));
    } else if (enrolment.isFinished()) {
      enrolment.clearFinalGrade();
    }
    notifyGraded(enrolment, assignment, valueBefore, grade.getValue(), finalBefore);
    return new GradeResponseDTO(GradeSheetDTO.Row.from(enrolment, grades), weightsComplete);
  }

  // a new or changed grade tells the student, the same value again doesn't. a final grade it sets or changes
  // is told too, one that goes away isn't
  private void notifyGraded(Enrolment enrolment, Assignment assignment, Double valueBefore, double value,
      Integer finalBefore) {
    SubjectEdition edition = enrolment.getSubjectEdition();
    String subject = edition.getSubject().getName();
    if (valueBefore == null || Double.compare(valueBefore, value) != 0) {
      notificationService.notify(enrolment.getStudent(),
          valueBefore == null ? NotificationType.GRADE_GIVEN : NotificationType.GRADE_CHANGED,
          NotificationTarget.SUBJECT_EDITION, edition.getId(),
          Map.of("assignment", assignment.getName(), "subject", subject));
    }
    Integer finalGrade = enrolment.getFinalGrade();
    if (finalGrade != null && !finalGrade.equals(finalBefore)) {
      notificationService.notify(enrolment.getStudent(), NotificationType.FINAL_GRADE_SET,
          NotificationTarget.SUBJECT_EDITION, edition.getId(), Map.of("subject", subject, "finalGrade", finalGrade));
    }
  }

  // GR2: weighted average rounded half up, so 9.5 passes
  private static int finalGrade(List<Grade> grades) {
    return grades.stream()
        .map(grade -> BigDecimal.valueOf(grade.getValue()).multiply(grade.getAssignment().getWeight()))
        .reduce(BigDecimal.ZERO, BigDecimal::add)
        .setScale(0, RoundingMode.HALF_UP)
        .intValue();
  }

}
