package com.etec.timetabling.repository;

import com.etec.timetabling.domain.PreferenceType;
import com.etec.timetabling.domain.ProfessorPreference;
import java.time.LocalTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/**
 * Repositório para preferências de horário dos professores.
 */
@Repository
public interface ProfessorPreferenceRepository extends JpaRepository<ProfessorPreference, Long> {

    /** Preferências de um professor específico. */
    List<ProfessorPreference> findByProfessorId(Long professorId);

    /** Preferências de um professor para um dia da semana específico. */
    List<ProfessorPreference> findByProfessorIdAndDayOfWeek(Long professorId, int dayOfWeek);

    /** Todas as preferências de uma matéria. */
    List<ProfessorPreference> findBySubjectId(Long subjectId);

    @Query("""
        SELECT COUNT(p) > 0 FROM ProfessorPreference p
        WHERE p.professor.id = :professorId
          AND (:excludeId IS NULL OR p.id <> :excludeId)
          AND ((:subjectId IS NULL AND p.subject IS NULL) OR (p.subject.id = :subjectId))
          AND p.dayOfWeek = :dayOfWeek
          AND ((:startTime IS NULL AND p.startTime IS NULL) OR (p.startTime = :startTime))
          AND ((:endTime IS NULL AND p.endTime IS NULL) OR (p.endTime = :endTime))
          AND p.type = :type
    """)
    boolean existsDuplicate(
        @Param("professorId") Long professorId,
        @Param("subjectId") Long subjectId,
        @Param("dayOfWeek") int dayOfWeek,
        @Param("startTime") LocalTime startTime,
        @Param("endTime") LocalTime endTime,
        @Param("type") PreferenceType type,
        @Param("excludeId") Long excludeId
    );

    void deleteByProfessorId(Long professorId);

    void deleteBySubjectId(Long subjectId);
}

