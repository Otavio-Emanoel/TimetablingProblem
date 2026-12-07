package com.etec.timetabling.web;

import com.etec.timetabling.domain.Professor;
import com.etec.timetabling.domain.ProfessorUnavailability;
import com.etec.timetabling.repository.ProfessorRepository;
import com.etec.timetabling.repository.ProfessorUnavailabilityRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/unavailability")
public class ProfessorUnavailabilityController {
    private final ProfessorUnavailabilityRepository unavailabilityRepository;
    private final ProfessorRepository professorRepository;

    public ProfessorUnavailabilityController(
        ProfessorUnavailabilityRepository unavailabilityRepository,
        ProfessorRepository professorRepository
    ) {
        this.unavailabilityRepository = unavailabilityRepository;
        this.professorRepository = professorRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<UnavailabilityResponse> list(
        @RequestParam(name = "professorId", required = false) Long professorId
    ) {
        List<ProfessorUnavailability> entries = professorId == null
            ? unavailabilityRepository.findAll()
            : unavailabilityRepository.findByProfessorId(professorId);

        return entries.stream()
            .map(this::toResponse)
            .toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public UnavailabilityResponse get(@PathVariable Long id) {
        ProfessorUnavailability entry = unavailabilityRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return toResponse(entry);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UnavailabilityResponse create(@Valid @RequestBody UnavailabilityRequest request) {
        Professor professor = professorRepository.findById(request.professorId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (!request.startTime().isBefore(request.endTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid time range");
        }

        if (unavailabilityRepository.existsByProfessorIdAndDayOfWeekAndStartTimeAndEndTime(
                professor.getId(), request.dayOfWeek(), request.startTime(), request.endTime())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Restricao de horario ja cadastrada para este professor");
        }

        ProfessorUnavailability entry = new ProfessorUnavailability();
        entry.setProfessor(professor);
        entry.setDayOfWeek(request.dayOfWeek());
        entry.setStartTime(request.startTime());
        entry.setEndTime(request.endTime());
        ProfessorUnavailability saved = unavailabilityRepository.save(entry);

        return toResponse(saved);
    }

    @PutMapping("/{id}")
    @Transactional
    public UnavailabilityResponse update(@PathVariable Long id, @Valid @RequestBody UnavailabilityRequest request) {
        ProfessorUnavailability entry = unavailabilityRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Professor professor = professorRepository.findById(request.professorId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        if (!request.startTime().isBefore(request.endTime())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid time range");
        }

        if (unavailabilityRepository.existsByProfessorIdAndDayOfWeekAndStartTimeAndEndTimeAndIdNot(
                professor.getId(), request.dayOfWeek(), request.startTime(), request.endTime(), id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Restricao de horario ja cadastrada para este professor");
        }

        entry.setProfessor(professor);
        entry.setDayOfWeek(request.dayOfWeek());
        entry.setStartTime(request.startTime());
        entry.setEndTime(request.endTime());
        return toResponse(unavailabilityRepository.save(entry));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        if (!unavailabilityRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        unavailabilityRepository.deleteById(id);
    }

    private UnavailabilityResponse toResponse(ProfessorUnavailability entry) {
        return new UnavailabilityResponse(
            entry.getId(),
            entry.getProfessor().getId(),
            entry.getProfessor().getName(),
            entry.getDayOfWeek(),
            entry.getStartTime().toString(),
            entry.getEndTime().toString()
        );
    }

    public record UnavailabilityRequest(
        @NotNull @Positive Long professorId,
        @NotNull @Min(0) @Max(7) Integer dayOfWeek,
        @NotNull LocalTime startTime,
        @NotNull LocalTime endTime
    ) {
    }

    public record UnavailabilityResponse(
        Long id,
        Long professorId,
        String professorName,
        int dayOfWeek,
        String startTime,
        String endTime
    ) {
    }
}
