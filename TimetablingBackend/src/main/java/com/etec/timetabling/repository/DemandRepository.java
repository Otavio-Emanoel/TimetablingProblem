package com.etec.timetabling.repository;

import com.etec.timetabling.domain.Demand;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DemandRepository extends JpaRepository<Demand, Long> {
    List<Demand> findBySubjectClassGroupId(Long classGroupId);

    List<Demand> findBySubjectId(Long subjectId);

    List<Demand> findByProfessorsId(Long professorId);

    boolean existsBySubjectId(Long subjectId);

    void deleteBySubjectId(Long subjectId);

    void deleteBySubjectClassGroupId(Long classGroupId);
}
