package com.etec.timetabling.repository;

import com.etec.timetabling.domain.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LessonRepository extends JpaRepository<Lesson, Long> {
    void deleteByTeacherId(Long teacherId);

    void deleteByClassGroupId(Long classGroupId);

    void deleteBySubjectId(Long subjectId);

    void deleteByTimeslotId(Long timeslotId);
}
