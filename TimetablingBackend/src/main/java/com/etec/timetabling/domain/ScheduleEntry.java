package com.etec.timetabling.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.util.HashSet;
import java.util.Set;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(
    name = "schedule_entry",
    indexes = {
        @Index(name = "idx_sched_class_group", columnList = "class_group_id"),
        @Index(name = "idx_sched_timeslot", columnList = "timeslot_id"),
        @Index(name = "idx_sched_subject", columnList = "subject_id")
    },
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_schedule_entry_class_timeslot", columnNames = {"class_group_id", "timeslot_id"})
    }
)
@Getter
@Setter
@NoArgsConstructor
public class ScheduleEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "timeslot_id")
    private Timeslot timeslot;

    @ManyToOne(optional = false)
    @JoinColumn(name = "class_group_id")
    private ClassGroup classGroup;

    @ManyToOne(optional = false)
    @JoinColumn(name = "subject_id")
    private Subject subject;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
        name = "schedule_entry_professor",
        joinColumns = @JoinColumn(name = "schedule_entry_id"),
        inverseJoinColumns = @JoinColumn(name = "professor_id")
    )
    private Set<Professor> professors = new HashSet<>();

    @Column(nullable = false)
    private boolean locked = false;
}
