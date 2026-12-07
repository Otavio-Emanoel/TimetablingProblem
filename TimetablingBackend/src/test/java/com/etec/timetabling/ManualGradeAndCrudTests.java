package com.etec.timetabling;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.etec.timetabling.domain.ClassGroup;
import com.etec.timetabling.domain.Professor;
import com.etec.timetabling.domain.ShiftType;
import com.etec.timetabling.domain.Subject;
import com.etec.timetabling.domain.Timeslot;
import com.etec.timetabling.web.ClassGroupController;
import com.etec.timetabling.web.GradeController;
import com.etec.timetabling.web.ProfessorController;
import com.etec.timetabling.web.ProfessorUnavailabilityController;
import com.etec.timetabling.web.SubjectController;
import com.etec.timetabling.web.SummaryController;
import com.etec.timetabling.web.TimeslotController;
import java.time.LocalTime;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@ActiveProfiles("test")
class ManualGradeAndCrudTests {

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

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
    private ProfessorUnavailabilityController unavailabilityController;

    @Autowired
    private GradeController gradeController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
        summaryController.resetAll();
    }

    @Test
    void putEndpointsWorkForTimeslotsUnavailabilityAndPreferencesIncludingDifferentSubjects() throws Exception {
        Timeslot slot = timeslotController.create(
            new TimeslotController.TimeslotRequest("1", LocalTime.of(8, 0), LocalTime.of(8, 50), ShiftType.REGULAR));

        mockMvc.perform(put("/api/timeslots/{id}", slot.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"dayOfWeek": "2", "startTime": "08:50", "endTime": "09:40", "shiftType": "REGULAR"}
                    """))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.dayOfWeek").value(2))
            .andExpect(jsonPath("$.startTime").value("08:50:00"));

        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. Update"));
        var unavail = unavailabilityController.create(
            new ProfessorUnavailabilityController.UnavailabilityRequest(prof.getId(), 1, LocalTime.of(8, 0), LocalTime.of(8, 50)));

        mockMvc.perform(put("/api/unavailability/{id}", unavail.id())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"professorId": %d, "dayOfWeek": 3, "startTime": "10:00", "endTime": "11:40"}
                    """.formatted(prof.getId())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.dayOfWeek").value(3))
            .andExpect(jsonPath("$.endTime").value("11:40"));

        ClassGroup cg = classGroupController.create(new ClassGroupController.ClassGroupRequest("1UPD", ShiftType.REGULAR));
        Subject subjA = subjectController.create(new SubjectController.SubjectRequest("Algoritmos", cg.getId()));
        Subject subjB = subjectController.create(new SubjectController.SubjectRequest("Banco de Dados", cg.getId()));

        MvcResult p1Res = mockMvc.perform(post("/api/preferences")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"professorId": %d, "subjectId": %d, "dayOfWeek": 1, "startTime": "08:00", "endTime": "09:40", "weight": 6, "type": "PREFERRED"}
                    """.formatted(prof.getId(), subjA.getId())))
            .andExpect(status().isCreated())
            .andReturn();
        long prefId = objectMapper.readTree(p1Res.getResponse().getContentAsString()).get("id").asLong();

        // Mesmo dia/horário com matéria diferente deve ser permitido (não é duplicata)
        mockMvc.perform(post("/api/preferences")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"professorId": %d, "subjectId": %d, "dayOfWeek": 1, "startTime": "08:00", "endTime": "09:40", "weight": 7, "type": "PREFERRED"}
                    """.formatted(prof.getId(), subjB.getId())))
            .andExpect(status().isCreated());

        // Atualizar primeira preferência
        mockMvc.perform(put("/api/preferences/{id}", prefId)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"professorId": %d, "subjectId": %d, "dayOfWeek": 4, "startTime": "10:00", "endTime": "11:40", "weight": 9, "type": "AVOID"}
                    """.formatted(prof.getId(), subjA.getId())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.weight").value(9))
            .andExpect(jsonPath("$.type").value("AVOID"));

        mockMvc.perform(delete("/api/preferences/{id}", prefId))
            .andExpect(status().isNoContent());
    }

    @Test
    void manualEntryCrudLockingSafeSwapAndClearClassWorkEndToEnd() throws Exception {
        timeslotController.createDefaultEtecSchedule();
        Professor prof = professorController.create(new ProfessorController.ProfessorRequest("Prof. Manual"));
        ClassGroup cg1 = classGroupController.create(new ClassGroupController.ClassGroupRequest("1MAN", ShiftType.REGULAR));
        ClassGroup cg2 = classGroupController.create(new ClassGroupController.ClassGroupRequest("2MAN", ShiftType.REGULAR));

        Subject subj1 = subjectController.create(new SubjectController.SubjectRequest("Web I", cg1.getId()));
        Subject subj2 = subjectController.create(new SubjectController.SubjectRequest("Mobile I", cg1.getId()));
        Subject subjOther = subjectController.create(new SubjectController.SubjectRequest("Redes", cg2.getId()));

        unavailabilityController.create(new ProfessorUnavailabilityController.UnavailabilityRequest(
            prof.getId(), 3, LocalTime.of(8, 0), LocalTime.of(8, 50)));

        // Criar aula manual 1 (segunda 08:00)
        MvcResult create1 = mockMvc.perform(post("/api/grade/entry")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "classGroupId": %d,
                      "subjectId": %d,
                      "professorIds": [%d],
                      "dayOfWeek": 1,
                      "startTime": "08:00:00",
                      "force": false,
                      "locked": false
                    }
                    """.formatted(cg1.getId(), subj1.getId(), prof.getId())))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.subject").value("Web I"))
            .andExpect(jsonPath("$.locked").value(false))
            .andReturn();
        JsonNode e1Node = objectMapper.readTree(create1.getResponse().getContentAsString());
        long entry1Id = e1Node.get("id").asLong();

        // Criar aula manual 2 (terça 08:00)
        mockMvc.perform(post("/api/grade/entry")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "classGroupId": %d,
                      "subjectId": %d,
                      "professorIds": [%d],
                      "dayOfWeek": 2,
                      "startTime": "08:00:00",
                      "force": false,
                      "locked": false
                    }
                    """.formatted(cg1.getId(), subj2.getId(), prof.getId())))
            .andExpect(status().isCreated());

        // Tentar inserir em horário indisponível sem force retorna 409; com force=true cria
        mockMvc.perform(post("/api/grade/entry")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "classGroupId": %d,
                      "subjectId": %d,
                      "professorIds": [%d],
                      "dayOfWeek": 3,
                      "startTime": "08:00:00",
                      "force": false,
                      "locked": false
                    }
                    """.formatted(cg2.getId(), subjOther.getId(), prof.getId())))
            .andExpect(status().isConflict());

        mockMvc.perform(post("/api/grade/entry")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "classGroupId": %d,
                      "subjectId": %d,
                      "professorIds": [%d],
                      "dayOfWeek": 3,
                      "startTime": "08:00:00",
                      "force": true,
                      "locked": false
                    }
                    """.formatted(cg2.getId(), subjOther.getId(), prof.getId())))
            .andExpect(status().isCreated());

        // Travar entry1
        mockMvc.perform(patch("/api/grade/entry/{id}/lock", entry1Id)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"locked\": true}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.locked").value(true));

        // Trocar segunda 08:00 <-> terça 08:00 sob a unique constraint (deve funcionar sem 409)
        mockMvc.perform(post("/api/grade/mover")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "classGroupId": %d,
                      "fromDay": 1,
                      "fromStartTime": "08:00:00",
                      "toDay": 2,
                      "toStartTime": "08:00:00",
                      "force": false
                    }
                    """.formatted(cg1.getId())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.swapped").value(true));

        var afterSwap = gradeController.list(cg1.getId());
        assertThat(afterSwap).anyMatch(e -> e.dayOfWeek() == 2 && e.subject().equals("Web I") && e.locked());
        assertThat(afterSwap).anyMatch(e -> e.dayOfWeek() == 1 && e.subject().equals("Mobile I") && !e.locked());

        // /api/grade/todas inclui mesmo turmas vazias após limpar turma 2
        mockMvc.perform(delete("/api/grade/turma/{id}", cg2.getId()))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/grade/todas"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.['1MAN'].entries.length()").value(2))
            .andExpect(jsonPath("$.['2MAN'].entries.length()").value(0));

        mockMvc.perform(delete("/api/grade/entry/{id}", entry1Id))
            .andExpect(status().isNoContent());
        assertThat(gradeController.list(cg1.getId())).hasSize(1);
    }
}
