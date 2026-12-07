package com.etec.timetabling.web;

import com.etec.timetabling.service.GradeService;
import com.etec.timetabling.service.SolverCoordinatorService;
import com.etec.timetabling.service.SolverDiagnosticsService;
import com.etec.timetabling.service.SolverDiagnosticsService.DiagnosticReport;
import com.etec.timetabling.service.SolverService.SolverOptions;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/solver")
public class SolverController {

    private final SolverCoordinatorService solverCoordinatorService;
    private final SolverDiagnosticsService diagnosticsService;
    private final GradeService gradeService;

    public SolverController(
        SolverCoordinatorService solverCoordinatorService,
        SolverDiagnosticsService diagnosticsService,
        GradeService gradeService
    ) {
        this.solverCoordinatorService = solverCoordinatorService;
        this.diagnosticsService = diagnosticsService;
        this.gradeService = gradeService;
    }

    public boolean isRunning() {
        return solverCoordinatorService.isRunning();
    }

    @GetMapping("/validar")
    public ValidationResponse validate() {
        return diagnosticsService.validate();
    }

    @GetMapping("/diagnostico")
    public DiagnosticReport diagnose() {
        return diagnosticsService.diagnose();
    }

    @PostMapping("/iniciar")
    public SolverStatusResponse start(@RequestBody(required = false) SolverOptions options) {
        return solverCoordinatorService.start(options);
    }

    @PostMapping("/cancelar")
    public SolverStatusResponse cancel() {
        return solverCoordinatorService.cancel();
    }

    @GetMapping("/status")
    public SolverStatusResponse status() {
        return solverCoordinatorService.getStatus();
    }

    @GetMapping("/grade/{classGroupId}")
    public List<GradeEntryResponse> getGradeForClass(@PathVariable Long classGroupId) {
        return gradeService.listByClassGroup(classGroupId).stream()
            .map(e -> new GradeEntryResponse(
                e.id(),
                e.subjectId(),
                e.timeslotId(),
                e.dayOfWeek(),
                e.startTime(),
                e.endTime(),
                e.subject(),
                e.professors(),
                e.locked()
            ))
            .toList();
    }

    public record ValidationResponse(
        boolean feasible,
        int totalLessons,
        int totalSlots,
        List<String> errors,
        List<String> warnings
    ) {}

    public record SolverStatusResponse(
        String status,
        String timestamp,
        Integer scheduled,
        Integer unscheduled,
        String details,
        int attempt,
        int maxAttempts,
        long elapsedMs
    ) {}

    public record GradeEntryResponse(
        Long id,
        Long subjectId,
        Long timeslotId,
        int dayOfWeek,
        String startTime,
        String endTime,
        String subject,
        List<String> professors,
        boolean locked
    ) {}
}
