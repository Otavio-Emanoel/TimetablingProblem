package com.etec.timetabling;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.etec.timetabling.domain.ClassGroup;
import com.etec.timetabling.domain.Professor;
import com.etec.timetabling.domain.ScheduleEntry;
import com.etec.timetabling.domain.ShiftType;
import com.etec.timetabling.domain.Subject;
import com.etec.timetabling.domain.Timeslot;
import com.etec.timetabling.repository.ScheduleEntryRepository;
import com.etec.timetabling.repository.TimeslotRepository;
import com.etec.timetabling.service.SolverCoordinatorService;
import com.etec.timetabling.service.SolverService;
import com.etec.timetabling.service.SolverService.SolverOptions;
import com.etec.timetabling.web.ClassGroupController;
import com.etec.timetabling.web.DemandController;
import com.etec.timetabling.web.GradeController;
import com.etec.timetabling.web.ProfessorController;
import com.etec.timetabling.web.ProfessorUnavailabilityController;
import com.etec.timetabling.web.SubjectController;
import com.etec.timetabling.web.SummaryController;
import com.etec.timetabling.web.TimeslotController;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
@ActiveProfiles("test")
class SolverAndLockingTests {

    private MockMvc mockMvc;

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private SummaryController summaryController;

    @Autowired
    private TimeslotController timeslotController;

    @Autowired
    private ProfessorController professorController;

    @Autowired
    private ClassGroupController classGroupController;

    @Autowired
    private SubjectController subjectController;

    @Autowired
    private DemandController demandController;

    @Autowired
    private ProfessorUnavailabilityController unavailabilityController;

    @Autowired
    private GradeController gradeController;

    @Autowired
    private TimeslotRepository timeslotRepository;

    @Autowired
    private ScheduleEntryRepository scheduleEntryRepository;

    @Autowired
    private SolverService solverService;

    @Autowired
    private SolverCoordinatorService solverCoordinatorService;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        summaryController.resetAll();
    }

    @Test
    void seededSolverIsDeterministicAndExposesProgressMetrics() throws Exception {
        timeslotController.createDefaultEtecSchedule();
        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. Deterministico"));
        ClassGroup cg = classGroupController.create(new ClassGroupController.ClassGroupRequest("1DET", ShiftType.REGULAR));
        Subject s1 = subjectController.create(new SubjectController.SubjectRequest("Algoritmos", cg.getId()));
        Subject s2 = subjectController.create(new SubjectController.SubjectRequest("Matemática", cg.getId()));
        demandController.create(new DemandController.DemandRequest(s1.getId(), Set.of(prof.getId()), 3, false));
        demandController.create(new DemandController.DemandRequest(s2.getId(), Set.of(prof.getId()), 3, false));

        var firstRun = solverService.solve(new SolverOptions(4, 42L, true, true), null, null);
        assertThat(firstRun.scheduled()).isEqualTo(6);
        assertThat(firstRun.unscheduled()).isZero();
        var firstEntries = gradeController.list(cg.getId());

        var secondRun = solverService.solve(new SolverOptions(4, 42L, true, true), null, null);
        assertThat(secondRun.scheduled()).isEqualTo(6);
        var secondEntries = gradeController.list(cg.getId());
        assertThat(secondEntries)
            .extracting(e -> e.dayOfWeek() + "|" + e.startTime() + "|" + e.subject())
            .containsExactlyElementsOf(
                firstEntries.stream()
                    .map(e -> e.dayOfWeek() + "|" + e.startTime() + "|" + e.subject())
                    .toList()
            );

        mockMvc.perform(post("/api/solver/iniciar")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"maxAttempts\": 3, \"seed\": 99, \"preserveLocked\": true, \"optimizeWindows\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.maxAttempts").value(3));

        // Aguarda conclusão assíncrona no coordinator
        long deadline = System.currentTimeMillis() + 5000;
        while (solverCoordinatorService.isRunning() && System.currentTimeMillis() < deadline) {
            Thread.sleep(25);
        }

        mockMvc.perform(get("/api/solver/status"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"))
            .andExpect(jsonPath("$.scheduled").value(6))
            .andExpect(jsonPath("$.unscheduled").value(0))
            .andExpect(jsonPath("$.maxAttempts").value(3));
    }

    @Test
    void lockedEntriesArePreservedWithoutDoubleSchedulingDemand() {
        timeslotController.createDefaultEtecSchedule();
        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. Trava"));
        ClassGroup cg = classGroupController.create(new ClassGroupController.ClassGroupRequest("1LCK", ShiftType.REGULAR));
        Subject subj = subjectController.create(new SubjectController.SubjectRequest("Banco de Dados", cg.getId()));
        demandController.create(new DemandController.DemandRequest(subj.getId(), Set.of(prof.getId()), 3, false));

        Timeslot fridayLast = timeslotRepository.findByShiftTypeOrderByDayOfWeekAscStartTimeAsc(ShiftType.REGULAR).stream()
            .filter(t -> t.getDayOfWeek() == 5 && t.getStartTime().equals(LocalTime.of(12, 30)))
            .findFirst()
            .orElseThrow();

        ScheduleEntry locked = new ScheduleEntry();
        locked.setClassGroup(cg);
        locked.setSubject(subj);
        locked.setTimeslot(fridayLast);
        locked.setProfessors(Set.of(prof));
        locked.setLocked(true);
        ScheduleEntry savedLocked = scheduleEntryRepository.save(locked);

        var result = solverService.solve(new SolverOptions(5, 7L, true, true), null, null);
        assertThat(result.scheduled()).isEqualTo(3);
        assertThat(result.unscheduled()).isZero();

        var entries = gradeController.list(cg.getId());
        assertThat(entries).hasSize(3);
        assertThat(entries).anyMatch(e -> e.id().equals(savedLocked.getId()) && e.locked() && e.dayOfWeek() == 5);
    }

    @Test
    void skippedDemandWithoutTimeslotsCountsAsUnscheduled() {
        // Apenas slots INTEGRAL, mas turma REGULAR
        timeslotController.create(new TimeslotController.TimeslotRequest("1", LocalTime.of(13, 30), LocalTime.of(14, 20), ShiftType.INTEGRAL));
        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. SemSlot"));
        ClassGroup regularClass = classGroupController.create(new ClassGroupController.ClassGroupRequest("1REG", ShiftType.REGULAR));
        Subject subj = subjectController.create(new SubjectController.SubjectRequest("História", regularClass.getId()));
        demandController.create(new DemandController.DemandRequest(subj.getId(), Set.of(prof.getId()), 4, false));

        var result = solverService.solve();
        assertThat(result.scheduled()).isZero();
        assertThat(result.unscheduled()).isEqualTo(4);
    }

    @Test
    void auditCountsOneWindowAcrossLunchPlusOneFreePeriodAndRespectsWeekendEveryDayBlock() {
        timeslotController.createDefaultEtecSchedule();
        Timeslot satMorning = timeslotController.create(
            new TimeslotController.TimeslotRequest("6", LocalTime.of(8, 0), LocalTime.of(8, 50), ShiftType.INTEGRAL));

        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. Janela"));
        ClassGroup cg = classGroupController.create(new ClassGroupController.ClassGroupRequest("1JAN", ShiftType.INTEGRAL));
        Subject subj = subjectController.create(new SubjectController.SubjectRequest("Física", cg.getId()));
        demandController.create(new DemandController.DemandRequest(subj.getId(), Set.of(prof.getId()), 2, false));

        // Bloqueio dayOfWeek = 0 (todos os dias, incluindo sábado) às 08:00-08:50
        unavailabilityController.create(new ProfessorUnavailabilityController.UnavailabilityRequest(
            prof.getId(), 0, LocalTime.of(8, 0), LocalTime.of(8, 50)));

        // Solver não deve usar sábado 08:00 porque dayOfWeek == 0 agora cobre 1..7
        var result = solverService.solve();
        assertThat(result.scheduled()).isEqualTo(2);
        var entries = gradeController.list(cg.getId());
        assertThat(entries).noneMatch(e -> e.dayOfWeek() == 6 && e.startTime().startsWith("08:00"));

        // Cenário manual: aula 10:50-11:40 e aula 13:30-14:20 (almoço 12:30-13:30 + 1 aula vaga 11:40-12:30 = 50min efetivos -> 1 janela!)
        scheduleEntryRepository.deleteAll();
        List<Timeslot> integral = timeslotRepository.findByShiftTypeOrderByDayOfWeekAscStartTimeAsc(ShiftType.INTEGRAL);
        Timeslot mon1050 = integral.stream()
            .filter(t -> t.getDayOfWeek() == 1 && t.getStartTime().equals(LocalTime.of(10, 50)))
            .findFirst().orElseThrow();
        Timeslot mon1330 = integral.stream()
            .filter(t -> t.getDayOfWeek() == 1 && t.getStartTime().equals(LocalTime.of(13, 30)))
            .findFirst().orElseThrow();

        ScheduleEntry e1 = new ScheduleEntry();
        e1.setClassGroup(cg);
        e1.setSubject(subj);
        e1.setTimeslot(mon1050);
        e1.setProfessors(Set.of(prof));
        scheduleEntryRepository.save(e1);

        ScheduleEntry e2 = new ScheduleEntry();
        e2.setClassGroup(cg);
        e2.setSubject(subj);
        e2.setTimeslot(mon1330);
        e2.setProfessors(Set.of(prof));
        scheduleEntryRepository.save(e2);

        var audit = gradeController.auditGrades();
        assertThat(audit.totalWindows()).isEqualTo(1);
        assertThat(satMorning.getDayOfWeek()).isEqualTo(6);
    }
}
