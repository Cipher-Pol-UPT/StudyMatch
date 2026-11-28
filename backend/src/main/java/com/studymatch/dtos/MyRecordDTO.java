package com.studymatch.dtos;

import java.util.List;

// student information: averageGrade is null and the lists empty until something is finished
public record MyRecordDTO(Double averageGrade, List<CategoryLevelDTO> categoryLevels,
    List<EnrolmentRecordDTO> history) {
}
