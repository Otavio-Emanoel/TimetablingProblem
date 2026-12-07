package com.etec.timetabling.repository;

import com.etec.timetabling.domain.ScheduleEntry;
import com.etec.timetabling.domain.ShiftType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ScheduleEntryRepository extends JpaRepository<ScheduleEntry, Long> {
    List<ScheduleEntry> findByClassGroupId(Long classGroupId);

    Optional<ScheduleEntry> findByClassGroupIdAndTimeslotId(Long classGroupId, Long timeslotId);

    List<ScheduleEntry> findBySubjectId(Long subjectId);

    List<ScheduleEntry> findByTimeslotId(Long timeslotId);

    List<ScheduleEntry> findByProfessorsId(Long professorId);

    void deleteByClassGroupId(Long classGroupId);

    void deleteBySubjectId(Long subjectId);

    void deleteByTimeslotId(Long timeslotId);

    void deleteByClassGroupIdAndTimeslotShiftTypeNot(Long classGroupId, ShiftType shiftType);

    void deleteBySubjectIdAndClassGroupId(Long subjectId, Long classGroupId);

    void deleteByLockedFalse();
}

