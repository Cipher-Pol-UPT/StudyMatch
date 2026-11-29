package com.studymatch.services;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;
import com.studymatch.models.AcademicYear;
import com.studymatch.models.ClassSection;
import com.studymatch.repositories.ClassSectionRepository;

@Service
public class ClassSectionService {

  private final ClassSectionRepository classSectionRepository;

  public ClassSectionService(ClassSectionRepository classSectionRepository) {
    this.classSectionRepository = classSectionRepository;
  }

  // the classes the teacher teaches, in every year
  @Transactional(readOnly = true)
  public List<ClassSection> listTaughtBy(Long teacherNumber) {
    return classSectionRepository.findByTeacher_Number(teacherNumber);
  }

  // every class of the year, with its subject's weekly plan and degrees, for the timetable
  @Transactional(readOnly = true)
  public List<ClassSection> listOfYear(AcademicYear academicYear) {
    return classSectionRepository.findBySubjectEdition_AcademicYear(academicYear);
  }

  // NOT_FOUND for an edition that doesn't exist or doesn't have that code
  @Transactional(readOnly = true)
  public ClassSection getClassSection(Long subjectEditionId, String code) {
    return classSectionRepository.findBySubjectEdition_IdAndCode(subjectEditionId, code)
        .orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

}
