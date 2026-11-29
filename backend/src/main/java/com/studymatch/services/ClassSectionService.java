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

  @Transactional(readOnly = true)
  public ClassSection getClassSection(Long id) {
    return classSectionRepository.findById(id).orElseThrow(() -> new StudyMatchException(ErrorCode.NOT_FOUND));
  }

}
