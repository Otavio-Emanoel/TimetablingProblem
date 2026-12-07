package com.etec.timetabling.service;

import com.etec.timetabling.domain.ClassGroup;
import com.etec.timetabling.domain.Demand;
import com.etec.timetabling.domain.PreferenceType;
import com.etec.timetabling.domain.Professor;
import com.etec.timetabling.domain.ProfessorPreference;
import com.etec.timetabling.domain.ProfessorUnavailability;
import com.etec.timetabling.domain.ScheduleEntry;
import com.etec.timetabling.domain.ShiftType;
import com.etec.timetabling.domain.Subject;
import com.etec.timetabling.domain.Timeslot;
import com.etec.timetabling.repository.DemandRepository;
import com.etec.timetabling.repository.ProfessorPreferenceRepository;
import com.etec.timetabling.repository.ProfessorUnavailabilityRepository;
import com.etec.timetabling.repository.ScheduleEntryRepository;
import com.etec.timetabling.repository.TimeslotRepository;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BiConsumer;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Motor de geração de grade horária com:
 * <ul>
 * <li>Leitura e gravação em transações curtas (sem segurar locks durante o cálculo)</li>
 * <li>Randomização controlada e cancelamento cooperativo</li>
 * <li>Preferências de professores (soft-constraints com peso)</li>
 * <li>Backtracking local e fase de reparo</li>
 * <li>Relatório detalhado de conflitos para aulas não alocadas</li>
 * </ul>
 */
@Service
public class SolverService {

    private static final Logger log = LoggerFactory.getLogger(SolverService.class);

    private static final LocalTime LUNCH_START = LocalTime.of(12, 30);
    private static final LocalTime LUNCH_END = LocalTime.of(13, 30);

    /** Número padrão de tentativas completas que o solver faz, selecionando a melhor. */
    public static final int DEFAULT_MAX_ATTEMPTS = 25;

    /** Profundidade máxima de backtracking por unidade falhada. */
    private static final int BACKTRACK_DEPTH = 20;

    private final DemandRepository demandRepository;
    private final ScheduleEntryRepository scheduleEntryRepository;
    private final TimeslotRepository timeslotRepository;
    private final ProfessorUnavailabilityRepository unavailabilityRepository;
    private final ProfessorPreferenceRepository preferenceRepository;
    private final EntityManager entityManager;
    private final TransactionTemplate readTx;
    private final TransactionTemplate writeTx;

    public SolverService(
            DemandRepository demandRepository,
            ScheduleEntryRepository scheduleEntryRepository,
            TimeslotRepository timeslotRepository,
            ProfessorUnavailabilityRepository unavailabilityRepository,
            ProfessorPreferenceRepository preferenceRepository,
            EntityManager entityManager,
            PlatformTransactionManager transactionManager) {
        this.demandRepository = demandRepository;
        this.scheduleEntryRepository = scheduleEntryRepository;
        this.timeslotRepository = timeslotRepository;
        this.unavailabilityRepository = unavailabilityRepository;
        this.preferenceRepository = preferenceRepository;
        this.entityManager = entityManager;
        this.readTx = new TransactionTemplate(transactionManager);
        this.readTx.setReadOnly(true);
        this.writeTx = new TransactionTemplate(transactionManager);
    }

    // ========================= SNAPSHOTS & RECORDS =========================

    private record ProfSnap(long id, String name) {
    }

    private record ClassSnap(long id, String name, ShiftType shiftType) {
    }

    private record SlotSnap(long id, int dayOfWeek, LocalTime startTime, LocalTime endTime, ShiftType shiftType) {
    }

    private record DemandSnap(
            long id,
            long subjectId,
            String subjectName,
            ClassSnap classGroup,
            List<ProfSnap> professors,
            int quantityPerWeek,
            boolean allowDoubleLesson) {
    }

    private record UnavailSnap(long professorId, int dayOfWeek, LocalTime startTime, LocalTime endTime) {
    }

    private record PrefSnap(
            long professorId,
            Long subjectId,
            int dayOfWeek,
            LocalTime startTime,
            LocalTime endTime,
            int weight,
            PreferenceType type) {
    }

    private record SolverInput(
            List<DemandSnap> demands,
            List<SlotSnap> timeslots,
            List<UnavailSnap> unavailabilities,
            List<PrefSnap> preferences,
            List<PlacedEntry> lockedEntries) {
    }

    private record TimeBlock(int dayOfWeek, LocalTime startTime, LocalTime endTime) {
        boolean overlaps(int day, LocalTime start, LocalTime end) {
            return this.dayOfWeek == day
                    && this.startTime.isBefore(end)
                    && this.endTime.isAfter(start);
        }
    }

    private record SlotPair(SlotSnap first, SlotSnap second) {
    }

    private record PlacedEntry(
            SlotSnap slot,
            ClassSnap classGroup,
            long subjectId,
            String subjectName,
            List<ProfSnap> professors,
            boolean locked) {
    }

    private static class SchedulingUnit {
        final long subjectId;
        final String subjectName;
        final ClassSnap classGroup;
        final List<ProfSnap> professors;
        final List<SlotSnap> eligibleSlots;
        final boolean isDouble;

        SchedulingUnit(
                long subjectId,
                String subjectName,
                ClassSnap classGroup,
                List<ProfSnap> professors,
                List<SlotSnap> eligibleSlots,
                boolean isDouble) {
            this.subjectId = subjectId;
            this.subjectName = subjectName;
            this.classGroup = classGroup;
            this.professors = professors;
            this.eligibleSlots = eligibleSlots;
            this.isDouble = isDouble;
        }
    }

    /** Resultado detalhado do solver. */
    public record SolverResult(int scheduled, int unscheduled, String details) {
    }

    /** Opções configuráveis de execução do solver. */
    public record SolverOptions(
            Integer maxAttempts,
            Long seed,
            Boolean preserveLocked,
            Boolean optimizeWindows) {

        public static SolverOptions defaults() {
            return new SolverOptions(DEFAULT_MAX_ATTEMPTS, null, true, true);
        }

        public int effectiveMaxAttempts() {
            if (maxAttempts == null) {
                return DEFAULT_MAX_ATTEMPTS;
            }
            return Math.max(1, Math.min(100, maxAttempts));
        }

        public boolean isPreserveLocked() {
            return preserveLocked == null || preserveLocked;
        }

        public boolean isOptimizeWindows() {
            return optimizeWindows == null || optimizeWindows;
        }
    }

    /** Motivo detalhado de conflito para uma aula não alocada. */
    private record ConflictReason(
            String subjectName,
            String classGroupName,
            List<String> professorNames,
            boolean isDouble,
            List<String> reasons) {
    }

    // ========================= SOLVER PRINCIPAL =========================

    public SolverResult solve() {
        return solve(SolverOptions.defaults(), null, null);
    }

    public SolverResult solve(AtomicBoolean cancelRequested, BiConsumer<Integer, Integer> progressCallback) {
        return solve(SolverOptions.defaults(), cancelRequested, progressCallback);
    }

    public SolverResult solve(
            SolverOptions rawOptions,
            AtomicBoolean cancelRequested,
            BiConsumer<Integer, Integer> progressCallback) {
        SolverOptions options = rawOptions != null ? rawOptions : SolverOptions.defaults();
        int maxAttempts = options.effectiveMaxAttempts();

        log.info("========================================");
        log.info("          SOLVER INICIANDO              ");
        log.info("========================================");

        SolverInput input = readTx.execute(status -> loadSolverInput());
        if (input == null) {
            return new SolverResult(0, 0, "Falha ao carregar dados do solver.");
        }

        List<DemandSnap> allDemands = input.demands();
        List<SlotSnap> allTimeslots = input.timeslots();
        List<UnavailSnap> allUnavailabilities = input.unavailabilities();
        List<PrefSnap> allPreferences = input.preferences();
        List<PlacedEntry> lockedEntries = options.isPreserveLocked() ? input.lockedEntries() : List.of();

        log.info("Dados: {} demandas, {} timeslots, {} indisponibilidades, {} preferências, {} aulas travadas",
                allDemands.size(), allTimeslots.size(),
                allUnavailabilities.size(), allPreferences.size(), lockedEntries.size());

        // Validações
        if (allDemands.isEmpty() && lockedEntries.isEmpty()) {
            writeTx.executeWithoutResult(status -> clearScheduleEntries(false));
            return new SolverResult(0, 0, "Nenhuma demanda cadastrada.");
        }
        if (allTimeslots.isEmpty()) {
            writeTx.executeWithoutResult(status -> clearScheduleEntries(options.isPreserveLocked()));
            int total = allDemands.stream().mapToInt(DemandSnap::quantityPerWeek).sum();
            return new SolverResult(lockedEntries.size(), Math.max(0, total - lockedEntries.size()), "Nenhum timeslot cadastrado.");
        }

        // Indexar timeslots por turno
        Map<ShiftType, List<SlotSnap>> timeslotsByShift = allTimeslots.stream()
                .sorted(Comparator.comparingInt(SlotSnap::dayOfWeek)
                        .thenComparing(SlotSnap::startTime))
                .collect(Collectors.groupingBy(SlotSnap::shiftType));

        for (var e : timeslotsByShift.entrySet()) {
            log.info("  Turno {}: {} slots", e.getKey(), e.getValue().size());
        }

        // Pré-computar pares consecutivos (aula dupla)
        Map<ShiftType, List<SlotPair>> consecutivePairsByShift = new HashMap<>();
        for (var entry : timeslotsByShift.entrySet()) {
            List<SlotSnap> slots = entry.getValue();
            List<SlotPair> pairs = new ArrayList<>();
            for (int i = 0; i < slots.size() - 1; i++) {
                SlotSnap a = slots.get(i);
                SlotSnap b = slots.get(i + 1);
                if (a.dayOfWeek() == b.dayOfWeek()
                        && a.endTime().equals(b.startTime())) {
                    pairs.add(new SlotPair(a, b));
                }
            }
            consecutivePairsByShift.put(entry.getKey(), pairs);
            log.info("  Turno {}: {} pares consecutivos", entry.getKey(), pairs.size());
        }

        // Expandir indisponibilidades (dayOfWeek=0 → todos os dias 1..7)
        Map<Long, List<TimeBlock>> unavailByProf = buildUnavailabilityMap(allUnavailabilities);

        // Indexar preferências por professor
        Map<Long, List<PrefSnap>> prefsByProf = allPreferences.stream()
                .collect(Collectors.groupingBy(PrefSnap::professorId));
        log.info("  {} professores com preferências cadastradas", prefsByProf.size());

        // Pressão de demanda por professor
        Map<Long, Integer> profDemandPressure = new HashMap<>();
        for (DemandSnap d : allDemands) {
            for (ProfSnap p : d.professors()) {
                profDemandPressure.merge(p.id(), d.quantityPerWeek(), Integer::sum);
            }
        }

        UnitBuildResult buildResult = buildSchedulingUnits(allDemands, timeslotsByShift, lockedEntries);
        List<SchedulingUnit> allUnits = buildResult.units();
        int skippedLessons = buildResult.skippedLessons();
        int totalLessons = allDemands.stream().mapToInt(DemandSnap::quantityPerWeek).sum();

        log.info("Total: {} aulas na demanda ({} unidades novas, {} travadas, {} ignoradas)",
                totalLessons, allUnits.size(), lockedEntries.size(), skippedLessons);

        if (allUnits.isEmpty() && lockedEntries.isEmpty()) {
            writeTx.executeWithoutResult(status -> clearScheduleEntries(false));
            String msg = skippedLessons > 0
                    ? String.format("Nenhuma unidade válida para alocar (%d aula(s) sem professor ou turno sem horários).", skippedLessons)
                    : "Nenhuma aula a alocar.";
            return new SolverResult(0, totalLessons, msg);
        }

        // Múltiplas tentativas sem segurar transação no banco
        AttemptResult bestAttempt = null;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            if (cancelRequested != null && cancelRequested.get()) {
                return new SolverResult(0, totalLessons, "Execução cancelada pelo usuário.");
            }

            Random rng = options.seed() != null
                    ? new Random(options.seed() + attempt)
                    : new Random();
            AttemptResult result = runSingleAttempt(
                    allUnits, lockedEntries, skippedLessons, profDemandPressure, unavailByProf, prefsByProf,
                    consecutivePairsByShift, timeslotsByShift, rng);

            if (progressCallback != null) {
                progressCallback.accept(attempt, maxAttempts);
            }

            log.info("  Tentativa {}: {} alocadas, {} não alocadas",
                    attempt, result.scheduled, result.unscheduled);

            if (bestAttempt == null
                    || result.scheduled > bestAttempt.scheduled
                    || (result.scheduled == bestAttempt.scheduled
                            && result.preferencesRespected > bestAttempt.preferencesRespected)
                    || (result.scheduled == bestAttempt.scheduled
                            && result.preferencesRespected == bestAttempt.preferencesRespected
                            && result.totalWindows < bestAttempt.totalWindows)) {
                bestAttempt = result;
            }

            if (options.seed() == null && result.unscheduled == 0 && (result.totalWindows == 0 || attempt >= 8)) {
                log.info("  Tentativa {} otimizada ({} janelas)! Parando.", attempt, bestAttempt.totalWindows);
                break;
            }
        }

        if (cancelRequested != null && cancelRequested.get()) {
            return new SolverResult(0, totalLessons, "Execução cancelada pelo usuário.");
        }

        if (bestAttempt != null && options.isOptimizeWindows()) {
            bestAttempt = optimizeWithLocalSearch(
                    bestAttempt, timeslotsByShift, unavailByProf, prefsByProf, cancelRequested);
        }

        if (cancelRequested != null && cancelRequested.get()) {
            return new SolverResult(0, totalLessons, "Execução cancelada pelo usuário.");
        }

        final AttemptResult finalBest = bestAttempt;
        final boolean preserveLocked = options.isPreserveLocked();
        writeTx.executeWithoutResult(status -> persistEntries(finalBest.entries(), preserveLocked));

        String details = buildReport(bestAttempt);

        log.info("========================================");
        log.info("          SOLVER FINALIZADO             ");
        log.info("  Alocadas: {}  |  Nao alocadas: {}",
                bestAttempt.scheduled, bestAttempt.unscheduled);
        bestAttempt.perClassCount.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .forEach(e -> log.info("  {}: {} aulas", e.getKey(), e.getValue()));
        if (!bestAttempt.conflicts.isEmpty()) {
            log.info("  Conflitos:");
            for (ConflictReason c : bestAttempt.conflicts) {
                log.info("    - {} / {} : {}", c.subjectName, c.classGroupName,
                        String.join("; ", c.reasons));
            }
        }
        if (bestAttempt.preferencesTotal > 0) {
            log.info("  Preferências: {}/{} atendidas",
                    bestAttempt.preferencesRespected, bestAttempt.preferencesTotal);
        }
        log.info("========================================");

        return new SolverResult(bestAttempt.scheduled, bestAttempt.unscheduled, details);
    }

    private SolverInput loadSolverInput() {
        List<DemandSnap> demands = demandRepository.findAll().stream()
                .map(d -> new DemandSnap(
                        d.getId(),
                        d.getSubject().getId(),
                        d.getSubject().getName(),
                        new ClassSnap(
                                d.getSubject().getClassGroup().getId(),
                                d.getSubject().getClassGroup().getName(),
                                d.getSubject().getClassGroup().getShiftType()),
                        d.getProfessors().stream()
                                .map(p -> new ProfSnap(p.getId(), p.getName()))
                                .toList(),
                        d.getQuantityPerWeek(),
                        d.isAllowDoubleLesson()))
                .toList();

        List<SlotSnap> timeslots = timeslotRepository.findAll().stream()
                .map(t -> new SlotSnap(t.getId(), t.getDayOfWeek(), t.getStartTime(), t.getEndTime(), t.getShiftType()))
                .toList();

        List<UnavailSnap> unavailabilities = unavailabilityRepository.findAll().stream()
                .map(u -> new UnavailSnap(u.getProfessor().getId(), u.getDayOfWeek(), u.getStartTime(), u.getEndTime()))
                .toList();

        List<PrefSnap> preferences = preferenceRepository.findAll().stream()
                .map(p -> new PrefSnap(
                        p.getProfessor().getId(),
                        p.getSubject() != null ? p.getSubject().getId() : null,
                        p.getDayOfWeek(),
                        p.getStartTime(),
                        p.getEndTime(),
                        p.getWeight(),
                        p.getType()))
                .toList();

        List<PlacedEntry> lockedEntries = scheduleEntryRepository.findAll().stream()
                .filter(ScheduleEntry::isLocked)
                .map(e -> new PlacedEntry(
                        new SlotSnap(
                                e.getTimeslot().getId(),
                                e.getTimeslot().getDayOfWeek(),
                                e.getTimeslot().getStartTime(),
                                e.getTimeslot().getEndTime(),
                                e.getTimeslot().getShiftType()),
                        new ClassSnap(
                                e.getClassGroup().getId(),
                                e.getClassGroup().getName(),
                                e.getClassGroup().getShiftType()),
                        e.getSubject().getId(),
                        e.getSubject().getName(),
                        e.getProfessors().stream()
                                .map(p -> new ProfSnap(p.getId(), p.getName()))
                                .toList(),
                        true))
                .toList();

        return new SolverInput(demands, timeslots, unavailabilities, preferences, lockedEntries);
    }

    private void clearScheduleEntries(boolean preserveLocked) {
        if (preserveLocked) {
            scheduleEntryRepository.deleteByLockedFalse();
            scheduleEntryRepository.flush();
            log.info("Removidas entradas desbloqueadas anteriores (aulas travadas preservadas)");
        } else {
            long previousCount = scheduleEntryRepository.count();
            scheduleEntryRepository.deleteAll();
            scheduleEntryRepository.flush();
            log.info("Removidas {} entradas anteriores", previousCount);
        }
    }

    private void persistEntries(List<PlacedEntry> placedEntries, boolean preserveLocked) {
        clearScheduleEntries(preserveLocked);
        List<ScheduleEntry> toSave = new ArrayList<>(placedEntries.size());
        for (PlacedEntry pe : placedEntries) {
            if (preserveLocked && pe.locked()) {
                continue; // Mantém o registro travado original intacto no banco
            }
            ScheduleEntry entry = new ScheduleEntry();
            entry.setTimeslot(entityManager.getReference(Timeslot.class, pe.slot().id()));
            entry.setClassGroup(entityManager.getReference(ClassGroup.class, pe.classGroup().id()));
            entry.setSubject(entityManager.getReference(Subject.class, pe.subjectId()));
            entry.setLocked(pe.locked());
            Set<Professor> profRefs = new HashSet<>();
            for (ProfSnap p : pe.professors()) {
                profRefs.add(entityManager.getReference(Professor.class, p.id()));
            }
            entry.setProfessors(profRefs);
            toSave.add(entry);
        }
        if (!toSave.isEmpty()) {
            scheduleEntryRepository.saveAll(toSave);
        }
    }

    // ========================= TENTATIVA ÚNICA =========================

    private record AttemptResult(
            int scheduled,
            int unscheduled,
            List<PlacedEntry> entries,
            Map<String, Long> perClassCount,
            List<ConflictReason> conflicts,
            int preferencesRespected,
            int preferencesTotal,
            int totalWindows) {
    }

    private record UnitBuildResult(List<SchedulingUnit> units, int skippedLessons) {
    }

    private AttemptResult runSingleAttempt(
            List<SchedulingUnit> allUnits,
            List<PlacedEntry> lockedEntries,
            int skippedLessons,
            Map<Long, Integer> profDemandPressure,
            Map<Long, List<TimeBlock>> unavailByProf,
            Map<Long, List<PrefSnap>> prefsByProf,
            Map<ShiftType, List<SlotPair>> consecutivePairsByShift,
            Map<ShiftType, List<SlotSnap>> timeslotsByShift,
            Random rng) {

        Map<Long, List<SchedulingUnit>> unitsByClass = new LinkedHashMap<>();
        for (SchedulingUnit unit : allUnits) {
            unitsByClass.computeIfAbsent(unit.classGroup.id(), k -> new ArrayList<>())
                    .add(unit);
        }

        // Pré-computar MRV + jitter determinístico antes do sort para não violar o contrato do TimSort
        Map<SchedulingUnit, Integer> mrvRank = new IdentityHashMap<>(allUnits.size());
        for (SchedulingUnit unit : allUnits) {
            mrvRank.put(unit, countAvailableSlots(unit, unavailByProf) + rng.nextInt(5));
        }

        for (List<SchedulingUnit> group : unitsByClass.values()) {
            group.sort(Comparator
                    .comparing((SchedulingUnit u) -> !u.isDouble)
                    .thenComparingInt(u -> mrvRank.getOrDefault(u, 0))
                    .thenComparing(Comparator.comparingInt((SchedulingUnit u) -> u.professors.stream()
                            .mapToInt(p -> profDemandPressure.getOrDefault(p.id(), 0))
                            .max().orElse(0)).reversed()));
        }

        // Intercalar turmas (round-robin) com ordem de turmas randomizada
        List<List<SchedulingUnit>> groups = new ArrayList<>(unitsByClass.values());
        Collections.shuffle(groups, rng);

        List<SchedulingUnit> interleavedUnits = new ArrayList<>();
        boolean hasMore = true;
        int idx = 0;
        while (hasMore) {
            hasMore = false;
            for (List<SchedulingUnit> group : groups) {
                if (idx < group.size()) {
                    interleavedUnits.add(group.get(idx));
                    hasMore = true;
                }
            }
            idx++;
        }

        // Estado de alocação
        Map<Long, List<TimeBlock>> classGroupBlocks = new HashMap<>();
        Map<Long, List<TimeBlock>> professorBlocks = new HashMap<>();
        Map<String, Integer> subjectDayCount = new HashMap<>();
        Map<String, Integer> classGroupDayCount = new HashMap<>();

        int scheduled = 0;
        int unscheduled = skippedLessons;
        List<PlacedEntry> entries = new ArrayList<>();
        List<ConflictReason> conflicts = new ArrayList<>();
        List<SchedulingUnit> failedUnits = new ArrayList<>();

        for (PlacedEntry locked : lockedEntries) {
            entries.add(locked);
            scheduled++;
            SlotSnap slot = locked.slot();
            TimeBlock block = new TimeBlock(slot.dayOfWeek(), slot.startTime(), slot.endTime());
            classGroupBlocks.computeIfAbsent(locked.classGroup().id(), k -> new ArrayList<>()).add(block);
            for (ProfSnap prof : locked.professors()) {
                professorBlocks.computeIfAbsent(prof.id(), k -> new ArrayList<>()).add(block);
            }
            String subjDayKey = locked.classGroup().id() + "-" + locked.subjectId() + "-" + slot.dayOfWeek();
            subjectDayCount.merge(subjDayKey, 1, Integer::sum);
            String cgDayKey = locked.classGroup().id() + "-" + slot.dayOfWeek();
            classGroupDayCount.merge(cgDayKey, 1, Integer::sum);
        }

        for (SchedulingUnit unit : interleavedUnits) {
            if (unit.isDouble) {
                boolean placed = scheduleDouble(
                        unit, classGroupBlocks, professorBlocks,
                        unavailByProf, prefsByProf, subjectDayCount,
                        classGroupDayCount,
                        consecutivePairsByShift.getOrDefault(
                                unit.classGroup.shiftType(), List.of()),
                        entries, rng);

                if (placed) {
                    scheduled += 2;
                } else {
                    for (int i = 0; i < 2; i++) {
                        SlotSnap slot = findBestSingleSlot(
                                unit, classGroupBlocks, professorBlocks,
                                unavailByProf, prefsByProf,
                                subjectDayCount, classGroupDayCount, rng);
                        if (slot != null) {
                            placeEntry(slot, unit, classGroupBlocks, professorBlocks,
                                    subjectDayCount, classGroupDayCount, entries);
                            scheduled++;
                        } else {
                            boolean recovered = tryBacktrack(
                                    unit, classGroupBlocks, professorBlocks,
                                    unavailByProf, prefsByProf,
                                    subjectDayCount, classGroupDayCount,
                                    entries, timeslotsByShift, rng);
                            if (recovered) {
                                scheduled++;
                            } else {
                                unscheduled++;
                                SchedulingUnit failedSingle = new SchedulingUnit(
                                        unit.subjectId, unit.subjectName, unit.classGroup,
                                        unit.professors, unit.eligibleSlots, false);
                                failedUnits.add(failedSingle);
                                conflicts.add(analyzeConflict(
                                        unit, classGroupBlocks, professorBlocks,
                                        unavailByProf));
                            }
                        }
                    }
                }
            } else {
                SlotSnap bestSlot = findBestSingleSlot(
                        unit, classGroupBlocks, professorBlocks,
                        unavailByProf, prefsByProf,
                        subjectDayCount, classGroupDayCount, rng);

                if (bestSlot != null) {
                    placeEntry(bestSlot, unit, classGroupBlocks, professorBlocks,
                            subjectDayCount, classGroupDayCount, entries);
                    scheduled++;
                } else {
                    boolean recovered = tryBacktrack(
                            unit, classGroupBlocks, professorBlocks,
                            unavailByProf, prefsByProf,
                            subjectDayCount, classGroupDayCount,
                            entries, timeslotsByShift, rng);
                    if (recovered) {
                        scheduled++;
                    } else {
                        unscheduled++;
                        failedUnits.add(unit);
                        conflicts.add(analyzeConflict(
                                unit, classGroupBlocks, professorBlocks,
                                unavailByProf));
                    }
                }
            }
        }

        // Repair Phase
        if (!failedUnits.isEmpty()) {
            for (int repairPass = 0; repairPass < 5 && !failedUnits.isEmpty(); repairPass++) {
                Collections.shuffle(failedUnits, rng);
                List<SchedulingUnit> stillFailed = new ArrayList<>();
                for (SchedulingUnit failedUnit : failedUnits) {
                    SlotSnap slot = findBestSingleSlot(
                            failedUnit, classGroupBlocks, professorBlocks,
                            unavailByProf, prefsByProf,
                            subjectDayCount, classGroupDayCount, rng);
                    if (slot != null) {
                        placeEntry(slot, failedUnit, classGroupBlocks, professorBlocks,
                                subjectDayCount, classGroupDayCount, entries);
                        scheduled++;
                        unscheduled--;
                        continue;
                    }
                    boolean recovered = tryBacktrack(
                            failedUnit, classGroupBlocks, professorBlocks,
                            unavailByProf, prefsByProf,
                            subjectDayCount, classGroupDayCount,
                            entries, timeslotsByShift, rng);
                    if (recovered) {
                        scheduled++;
                        unscheduled--;
                    } else {
                        stillFailed.add(failedUnit);
                    }
                }
                failedUnits = stillFailed;
            }
            conflicts.clear();
            for (SchedulingUnit failedUnit : failedUnits) {
                conflicts.add(analyzeConflict(failedUnit, classGroupBlocks, professorBlocks, unavailByProf));
            }
        }

        int prefsTotal = prefsByProf.values().stream().mapToInt(List::size).sum();
        int prefsRespected = prefsTotal > 0 ? countPreferencesMatched(entries, prefsByProf) : 0;

        Map<String, Long> perClassCount = entries.stream()
                .collect(Collectors.groupingBy(
                        e -> e.classGroup().name(), Collectors.counting()));

        int totalWindows = calculateTotalProfessorWindows(professorBlocks);

        return new AttemptResult(scheduled, unscheduled, entries,
                perClassCount, conflicts, prefsRespected, prefsTotal, totalWindows);
    }

    private int calculateTotalProfessorWindows(Map<Long, List<TimeBlock>> professorBlocks) {
        int windows = 0;
        for (List<TimeBlock> blocks : professorBlocks.values()) {
            Map<Integer, List<TimeBlock>> byDay = new HashMap<>();
            for (TimeBlock b : blocks) {
                byDay.computeIfAbsent(b.dayOfWeek(), k -> new ArrayList<>()).add(b);
            }
            for (List<TimeBlock> dayList : byDay.values()) {
                if (dayList.size() <= 1) continue;
                dayList.sort(Comparator.comparing(TimeBlock::startTime));
                for (int i = 0; i < dayList.size() - 1; i++) {
                    LocalTime endCurrent = dayList.get(i).endTime();
                    LocalTime startNext = dayList.get(i + 1).startTime();
                    windows += countGapWindows(endCurrent, startNext);
                }
            }
        }
        return windows;
    }

    static long effectiveGapMinutes(LocalTime endCurrent, LocalTime startNext) {
        long total = Duration.between(endCurrent, startNext).toMinutes();
        if (total <= 0) {
            return 0;
        }
        LocalTime overlapStart = endCurrent.isAfter(LUNCH_START) ? endCurrent : LUNCH_START;
        LocalTime overlapEnd = startNext.isBefore(LUNCH_END) ? startNext : LUNCH_END;
        long lunchOverlap = overlapStart.isBefore(overlapEnd)
                ? Duration.between(overlapStart, overlapEnd).toMinutes()
                : 0;
        return Math.max(0, total - lunchOverlap);
    }

    static int countGapWindows(LocalTime endCurrent, LocalTime startNext) {
        long effective = effectiveGapMinutes(endCurrent, startNext);
        if (effective < 45) {
            return 0;
        }
        return Math.max(1, (int) Math.round(effective / 50.0));
    }

    // ========================= LOCAL SEARCH POST-OPTIMIZATION =========================

    private AttemptResult optimizeWithLocalSearch(
            AttemptResult base,
            Map<ShiftType, List<SlotSnap>> timeslotsByShift,
            Map<Long, List<TimeBlock>> unavailByProf,
            Map<Long, List<PrefSnap>> prefsByProf,
            AtomicBoolean cancelRequested) {

        List<PlacedEntry> entries = new ArrayList<>(base.entries());
        if (entries.size() <= 1) {
            return base;
        }

        // Identificar pares consecutivos da mesma disciplina no mesmo dia para preservá-los intactos
        Set<Integer> doubleProtectedIndices = findConsecutiveSameSubjectIndices(entries);
        int currentQuality = evaluateGlobalQuality(entries, prefsByProf);

        for (int pass = 0; pass < 2; pass++) {
            if (cancelRequested != null && cancelRequested.get()) {
                break;
            }
            boolean improved = false;

            for (int i = 0; i < entries.size(); i++) {
                if (cancelRequested != null && cancelRequested.get()) {
                    break;
                }
                PlacedEntry current = entries.get(i);
                if (current.locked() || doubleProtectedIndices.contains(i)) {
                    continue;
                }
                long cgId = current.classGroup().id();
                List<SlotSnap> shiftSlots = timeslotsByShift.getOrDefault(current.classGroup().shiftType(), List.of());

                // 1. Tentar mover para um slot vazio da mesma turma
                SlotSnap bestEmptySlot = null;
                int bestMoveQuality = currentQuality;
                for (SlotSnap candidate : shiftSlots) {
                    if (candidate.id() == current.slot().id()) {
                        continue;
                    }
                    if (!isSlotFreeForClassAndProfs(candidate, cgId, current.professors(), entries, i, -1, unavailByProf)) {
                        continue;
                    }
                    PlacedEntry moved = new PlacedEntry(
                            candidate, current.classGroup(), current.subjectId(), current.subjectName(), current.professors(), false);
                    entries.set(i, moved);
                    int candidateQuality = evaluateGlobalQuality(entries, prefsByProf);
                    if (candidateQuality > bestMoveQuality) {
                        bestMoveQuality = candidateQuality;
                        bestEmptySlot = candidate;
                    }
                    entries.set(i, current);
                }

                if (bestEmptySlot != null) {
                    entries.set(i, new PlacedEntry(
                            bestEmptySlot, current.classGroup(), current.subjectId(), current.subjectName(), current.professors(), false));
                    currentQuality = bestMoveQuality;
                    improved = true;
                    doubleProtectedIndices = findConsecutiveSameSubjectIndices(entries);
                    continue;
                }

                // 2. Tentar trocar com outra aula simples da mesma turma
                int bestSwapIdx = -1;
                int bestSwapQuality = currentQuality;
                for (int j = i + 1; j < entries.size(); j++) {
                    PlacedEntry other = entries.get(j);
                    if (other.locked() || doubleProtectedIndices.contains(j)) {
                        continue;
                    }
                    if (other.classGroup().id() != cgId || other.subjectId() == current.subjectId()) {
                        continue;
                    }
                    if (!isSlotFreeForClassAndProfs(other.slot(), cgId, current.professors(), entries, i, j, unavailByProf)
                            || !isSlotFreeForClassAndProfs(current.slot(), cgId, other.professors(), entries, i, j, unavailByProf)) {
                        continue;
                    }
                    entries.set(i, new PlacedEntry(
                            other.slot(), current.classGroup(), current.subjectId(), current.subjectName(), current.professors(), false));
                    entries.set(j, new PlacedEntry(
                            current.slot(), other.classGroup(), other.subjectId(), other.subjectName(), other.professors(), false));
                    int candidateQuality = evaluateGlobalQuality(entries, prefsByProf);
                    if (candidateQuality > bestSwapQuality) {
                        bestSwapQuality = candidateQuality;
                        bestSwapIdx = j;
                    }
                    entries.set(i, current);
                    entries.set(j, other);
                }

                if (bestSwapIdx >= 0) {
                    PlacedEntry other = entries.get(bestSwapIdx);
                    entries.set(i, new PlacedEntry(
                            other.slot(), current.classGroup(), current.subjectId(), current.subjectName(), current.professors(), false));
                    entries.set(bestSwapIdx, new PlacedEntry(
                            current.slot(), other.classGroup(), other.subjectId(), other.subjectName(), other.professors(), false));
                    currentQuality = bestSwapQuality;
                    improved = true;
                    doubleProtectedIndices = findConsecutiveSameSubjectIndices(entries);
                }
            }

            if (!improved) {
                break;
            }
        }

        Map<Long, List<TimeBlock>> profBlocks = new HashMap<>();
        for (PlacedEntry pe : entries) {
            TimeBlock tb = new TimeBlock(pe.slot().dayOfWeek(), pe.slot().startTime(), pe.slot().endTime());
            for (ProfSnap p : pe.professors()) {
                profBlocks.computeIfAbsent(p.id(), k -> new ArrayList<>()).add(tb);
            }
        }
        int newWindows = calculateTotalProfessorWindows(profBlocks);
        int newPrefs = base.preferencesTotal() > 0 ? countPreferencesMatched(entries, prefsByProf) : 0;
        Map<String, Long> perClassCount = entries.stream()
                .collect(Collectors.groupingBy(e -> e.classGroup().name(), Collectors.counting()));

        return new AttemptResult(
                base.scheduled(),
                base.unscheduled(),
                entries,
                perClassCount,
                base.conflicts(),
                newPrefs,
                base.preferencesTotal(),
                newWindows);
    }

    private Set<Integer> findConsecutiveSameSubjectIndices(List<PlacedEntry> entries) {
        Set<Integer> protectedIndices = new HashSet<>();
        for (int i = 0; i < entries.size(); i++) {
            PlacedEntry a = entries.get(i);
            for (int j = i + 1; j < entries.size(); j++) {
                PlacedEntry b = entries.get(j);
                if (a.classGroup().id() == b.classGroup().id()
                        && a.subjectId() == b.subjectId()
                        && a.slot().dayOfWeek() == b.slot().dayOfWeek()
                        && (a.slot().endTime().equals(b.slot().startTime())
                                || b.slot().endTime().equals(a.slot().startTime()))) {
                    protectedIndices.add(i);
                    protectedIndices.add(j);
                }
            }
        }
        return protectedIndices;
    }

    private boolean isSlotFreeForClassAndProfs(
            SlotSnap targetSlot,
            long classGroupId,
            List<ProfSnap> profs,
            List<PlacedEntry> entries,
            int ignoreIndexA,
            int ignoreIndexB,
            Map<Long, List<TimeBlock>> unavailByProf) {

        int day = targetSlot.dayOfWeek();
        LocalTime start = targetSlot.startTime();
        LocalTime end = targetSlot.endTime();

        for (ProfSnap prof : profs) {
            for (TimeBlock u : unavailByProf.getOrDefault(prof.id(), List.of())) {
                if (u.overlaps(day, start, end)) {
                    return false;
                }
            }
        }

        for (int idx = 0; idx < entries.size(); idx++) {
            if (idx == ignoreIndexA || idx == ignoreIndexB) {
                continue;
            }
            PlacedEntry other = entries.get(idx);
            SlotSnap os = other.slot();
            if (os.dayOfWeek() != day) {
                continue;
            }
            boolean overlaps = os.startTime().isBefore(end) && os.endTime().isAfter(start);
            if (!overlaps) {
                continue;
            }
            if (other.classGroup().id() == classGroupId) {
                return false;
            }
            for (ProfSnap prof : profs) {
                if (other.professors().stream().anyMatch(op -> op.id() == prof.id())) {
                    return false;
                }
            }
        }
        return true;
    }

    private int evaluateGlobalQuality(List<PlacedEntry> entries, Map<Long, List<PrefSnap>> prefsByProf) {
        Map<Long, List<TimeBlock>> profBlocks = new HashMap<>();
        Map<Long, Map<Integer, List<TimeBlock>>> classDayBlocks = new HashMap<>();
        Map<String, Integer> subjDayCounts = new HashMap<>();

        for (PlacedEntry e : entries) {
            TimeBlock tb = new TimeBlock(e.slot().dayOfWeek(), e.slot().startTime(), e.slot().endTime());
            for (ProfSnap p : e.professors()) {
                profBlocks.computeIfAbsent(p.id(), k -> new ArrayList<>()).add(tb);
            }
            classDayBlocks
                    .computeIfAbsent(e.classGroup().id(), k -> new HashMap<>())
                    .computeIfAbsent(e.slot().dayOfWeek(), k -> new ArrayList<>())
                    .add(tb);
            String subjDayKey = e.classGroup().id() + "-" + e.subjectId() + "-" + e.slot().dayOfWeek();
            subjDayCounts.merge(subjDayKey, 1, Integer::sum);
        }

        int windows = calculateTotalProfessorWindows(profBlocks);
        int classInternalGaps = 0;
        for (Map<Integer, List<TimeBlock>> byDay : classDayBlocks.values()) {
            for (List<TimeBlock> blocks : byDay.values()) {
                if (blocks.size() <= 1) continue;
                blocks.sort(Comparator.comparing(TimeBlock::startTime));
                for (int k = 0; k < blocks.size() - 1; k++) {
                    classInternalGaps += countGapWindows(blocks.get(k).endTime(), blocks.get(k + 1).startTime());
                }
            }
        }
        int sameDayRepeats = 0;
        for (int count : subjDayCounts.values()) {
            if (count > 2) {
                sameDayRepeats += count - 2;
            }
        }
        int prefsMatched = prefsByProf.isEmpty() ? 0 : countPreferencesMatched(entries, prefsByProf);

        return prefsMatched * 40 - windows * 100 - classInternalGaps * 30 - sameDayRepeats * 150;
    }

    // ========================= BACKTRACKING =========================

    private boolean tryBacktrack(
            SchedulingUnit unit,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> unavailByProf,
            Map<Long, List<PrefSnap>> prefsByProf,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            List<PlacedEntry> entries,
            Map<ShiftType, List<SlotSnap>> timeslotsByShift,
            Random rng) {

        long cgId = unit.classGroup.id();

        List<PlacedEntry> candidates = new ArrayList<>();
        for (PlacedEntry entry : entries) {
            if (entry.locked()) {
                continue;
            }
            boolean blocksUnit = entry.classGroup().id() == cgId;
            if (!blocksUnit) {
                for (ProfSnap unitProf : unit.professors) {
                    if (entry.professors().stream().anyMatch(ep -> ep.id() == unitProf.id())) {
                        blocksUnit = true;
                        break;
                    }
                }
            }
            if (blocksUnit) {
                candidates.add(entry);
            }
        }

        if (candidates.isEmpty()) {
            return false;
        }

        Collections.shuffle(candidates, rng);

        int tried = 0;
        for (PlacedEntry victim : candidates) {
            if (tried >= BACKTRACK_DEPTH) {
                break;
            }
            tried++;

            SlotSnap victimSlot = victim.slot();
            List<SlotSnap> victimEligible = timeslotsByShift.getOrDefault(
                    victim.classGroup().shiftType(), List.of());

            SchedulingUnit victimUnit = new SchedulingUnit(
                    victim.subjectId(),
                    victim.subjectName(),
                    victim.classGroup(),
                    victim.professors(),
                    victimEligible,
                    false);

            removeEntry(victim, classGroupBlocks, professorBlocks,
                    subjectDayCount, classGroupDayCount, entries);

            SlotSnap slotForUnit = findBestSingleSlot(
                    unit, classGroupBlocks, professorBlocks,
                    unavailByProf, prefsByProf,
                    subjectDayCount, classGroupDayCount, rng);

            if (slotForUnit != null) {
                placeEntry(slotForUnit, unit, classGroupBlocks, professorBlocks,
                        subjectDayCount, classGroupDayCount, entries);

                SlotSnap newSlotForVictim = findBestSingleSlot(
                        victimUnit, classGroupBlocks, professorBlocks,
                        unavailByProf, prefsByProf,
                        subjectDayCount, classGroupDayCount, rng);

                if (newSlotForVictim != null) {
                    placeEntry(newSlotForVictim, victimUnit, classGroupBlocks,
                            professorBlocks, subjectDayCount, classGroupDayCount,
                            entries);
                    return true;
                } else {
                    removeLastEntry(entries, classGroupBlocks, professorBlocks,
                            subjectDayCount, classGroupDayCount);
                    placeEntry(victimSlot, victimUnit, classGroupBlocks, professorBlocks,
                            subjectDayCount, classGroupDayCount, entries);
                }
            } else {
                placeEntry(victimSlot, victimUnit, classGroupBlocks, professorBlocks,
                        subjectDayCount, classGroupDayCount, entries);
            }
        }

        return false;
    }

    // ========================= ANÁLISE DE CONFLITO =========================

    private ConflictReason analyzeConflict(
            SchedulingUnit unit,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> unavailByProf) {

        List<String> reasons = new ArrayList<>();
        int totalSlots = unit.eligibleSlots.size();
        int blockedByClass = 0;
        int blockedByProf = 0;
        int blockedByUnavail = 0;
        Map<String, Integer> profConflictCounts = new HashMap<>();

        for (SlotSnap slot : unit.eligibleSlots) {
            int day = slot.dayOfWeek();
            LocalTime start = slot.startTime();
            LocalTime end = slot.endTime();

            List<TimeBlock> cgBlocks = classGroupBlocks.getOrDefault(unit.classGroup.id(), List.of());
            boolean classBusy = cgBlocks.stream().anyMatch(b -> b.overlaps(day, start, end));
            if (classBusy) {
                blockedByClass++;
                continue;
            }

            boolean slotBusyByProf = false;
            boolean slotBusyByUnavail = false;
            for (ProfSnap prof : unit.professors) {
                List<TimeBlock> pBlocks = professorBlocks.getOrDefault(prof.id(), List.of());
                if (pBlocks.stream().anyMatch(b -> b.overlaps(day, start, end))) {
                    slotBusyByProf = true;
                    profConflictCounts.merge(prof.name(), 1, Integer::sum);
                }

                List<TimeBlock> pUnavail = unavailByProf.getOrDefault(prof.id(), List.of());
                if (pUnavail.stream().anyMatch(u -> u.overlaps(day, start, end))) {
                    slotBusyByUnavail = true;
                    profConflictCounts.merge(prof.name() + " (indisponível)", 1, Integer::sum);
                }
            }
            if (slotBusyByProf) {
                blockedByProf++;
            }
            if (slotBusyByUnavail) {
                blockedByUnavail++;
            }
        }

        if (blockedByClass > 0) {
            reasons.add(String.format(
                    "Turma '%s' ocupada em %d/%d slots",
                    unit.classGroup.name(), blockedByClass, totalSlots));
        }
        if (blockedByProf > 0) {
            reasons.add(String.format("Professor(es) ocupado(s) em %d slots", blockedByProf));
            for (var e : profConflictCounts.entrySet()) {
                reasons.add(String.format("  → %s: %d conflitos", e.getKey(), e.getValue()));
            }
        }
        if (blockedByUnavail > 0) {
            reasons.add(String.format("Indisponibilidade(s) bloqueiam %d slots", blockedByUnavail));
        }
        if (blockedByClass == 0 && blockedByProf == 0 && blockedByUnavail == 0) {
            reasons.add("Todos os slots já estão ocupados (capacidade esgotada)");
        }

        return new ConflictReason(
                unit.subjectName,
                unit.classGroup.name(),
                unit.professors.stream().map(ProfSnap::name).toList(),
                unit.isDouble,
                reasons);
    }

    // ========================= CONFLICT CHECK =========================

    private boolean hasConflict(
            SlotSnap slot,
            List<ProfSnap> professors,
            long classGroupId,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> unavailByProf) {

        int day = slot.dayOfWeek();
        LocalTime start = slot.startTime();
        LocalTime end = slot.endTime();

        List<TimeBlock> cgBlocks = classGroupBlocks.getOrDefault(classGroupId, List.of());
        for (TimeBlock cb : cgBlocks) {
            if (cb.overlaps(day, start, end)) {
                return true;
            }
        }

        for (ProfSnap prof : professors) {
            List<TimeBlock> blocks = professorBlocks.getOrDefault(prof.id(), List.of());
            for (TimeBlock b : blocks) {
                if (b.overlaps(day, start, end)) {
                    return true;
                }
            }

            List<TimeBlock> unavails = unavailByProf.getOrDefault(prof.id(), List.of());
            for (TimeBlock u : unavails) {
                if (u.overlaps(day, start, end)) {
                    return true;
                }
            }
        }

        return false;
    }

    // ========================= SCORING COM PREFERÊNCIAS =========================

    private int scoreSlot(
            SlotSnap slot,
            SchedulingUnit unit,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<PrefSnap>> prefsByProf,
            Random rng) {

        int score = 0;
        int day = slot.dayOfWeek();
        long cgId = unit.classGroup.id();
        long subjId = unit.subjectId;

        String subjDayKey = cgId + "-" + subjId + "-" + day;
        int existingSubjectOnDay = subjectDayCount.getOrDefault(subjDayKey, 0);
        score -= existingSubjectOnDay * 300;

        String cgDayKey = cgId + "-" + day;
        int totalOnDay = classGroupDayCount.getOrDefault(cgDayKey, 0);
        score -= totalOnDay * 50;

        List<TimeBlock> cgDayBlocks = classGroupBlocks.getOrDefault(cgId, List.of())
                .stream().filter(b -> b.dayOfWeek() == day).toList();
        if (!cgDayBlocks.isEmpty()) {
            boolean isAdjacent = cgDayBlocks.stream().anyMatch(b -> b.endTime().equals(slot.startTime())
                    || b.startTime().equals(slot.endTime()));
            if (isAdjacent) {
                score += 60;
            }
        }

        for (ProfSnap prof : unit.professors) {
            List<TimeBlock> profBlocks = professorBlocks.getOrDefault(prof.id(), List.of());
            List<TimeBlock> profDayBlocks = profBlocks.stream()
                    .filter(b -> b.dayOfWeek() == day)
                    .toList();

            if (!profDayBlocks.isEmpty()) {
                score += 25;

                long minEffectiveGap = Long.MAX_VALUE;
                long minRawGap = Long.MAX_VALUE;
                for (TimeBlock b : profDayBlocks) {
                    long effGap;
                    long rawGap;
                    if (!b.endTime().isAfter(slot.startTime())) {
                        rawGap = Duration.between(b.endTime(), slot.startTime()).toMinutes();
                        effGap = effectiveGapMinutes(b.endTime(), slot.startTime());
                    } else if (!slot.endTime().isAfter(b.startTime())) {
                        rawGap = Duration.between(slot.endTime(), b.startTime()).toMinutes();
                        effGap = effectiveGapMinutes(slot.endTime(), b.startTime());
                    } else {
                        rawGap = 0;
                        effGap = 0;
                    }
                    if (effGap < minEffectiveGap) {
                        minEffectiveGap = effGap;
                        minRawGap = rawGap;
                    }
                }

                if (minRawGap <= 20) {
                    score += 75;
                } else if (minEffectiveGap <= 20) {
                    score += 40;
                } else if (minEffectiveGap >= 45) {
                    int windowCount = Math.max(1, (int) Math.round(minEffectiveGap / 50.0));
                    score -= Math.min(180, windowCount * 45);
                }
            }

            if (profDayBlocks.size() >= 6) {
                score -= 80;
            }

            List<PrefSnap> prefs = prefsByProf.getOrDefault(prof.id(), List.of());
            for (PrefSnap pref : prefs) {
                if (matchesPreference(pref, slot, subjId)) {
                    int bonusMagnitude = pref.weight() * 50;
                    if (pref.type() == PreferenceType.PREFERRED) {
                        score += bonusMagnitude;
                    } else {
                        score -= bonusMagnitude;
                    }
                }
            }
        }

        int minuteOfDay = slot.startTime().getHour() * 60 + slot.startTime().getMinute();
        score -= minuteOfDay / 30;
        score += rng.nextInt(61) - 30;

        return score;
    }

    // ========================= FIND BEST SINGLE SLOT =========================

    private SlotSnap findBestSingleSlot(
            SchedulingUnit unit,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> unavailByProf,
            Map<Long, List<PrefSnap>> prefsByProf,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            Random rng) {

        SlotSnap bestSlot = null;
        int bestScore = Integer.MIN_VALUE;

        List<SlotSnap> shuffled = new ArrayList<>(unit.eligibleSlots);
        Collections.shuffle(shuffled, rng);

        for (SlotSnap slot : shuffled) {
            if (hasConflict(slot, unit.professors, unit.classGroup.id(),
                    classGroupBlocks, professorBlocks, unavailByProf)) {
                continue;
            }

            int score = scoreSlot(slot, unit, subjectDayCount, classGroupDayCount,
                    professorBlocks, classGroupBlocks, prefsByProf, rng);
            if (score > bestScore) {
                bestScore = score;
                bestSlot = slot;
            }
        }

        return bestSlot;
    }

    // ========================= SCHEDULE DOUBLE =========================

    private boolean scheduleDouble(
            SchedulingUnit unit,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<Long, List<TimeBlock>> unavailByProf,
            Map<Long, List<PrefSnap>> prefsByProf,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            List<SlotPair> availablePairs,
            List<PlacedEntry> entries,
            Random rng) {

        SlotPair bestPair = null;
        int bestScore = Integer.MIN_VALUE;

        List<SlotPair> shuffledPairs = new ArrayList<>(availablePairs);
        Collections.shuffle(shuffledPairs, rng);

        for (SlotPair pair : shuffledPairs) {
            if (!unit.eligibleSlots.contains(pair.first)
                    || !unit.eligibleSlots.contains(pair.second)) {
                continue;
            }

            if (hasConflict(pair.first, unit.professors, unit.classGroup.id(),
                    classGroupBlocks, professorBlocks, unavailByProf)) {
                continue;
            }
            if (hasConflict(pair.second, unit.professors, unit.classGroup.id(),
                    classGroupBlocks, professorBlocks, unavailByProf)) {
                continue;
            }

            int score = scoreSlot(pair.first, unit, subjectDayCount, classGroupDayCount,
                    professorBlocks, classGroupBlocks, prefsByProf, rng)
                    + scoreSlot(pair.second, unit, subjectDayCount, classGroupDayCount,
                            professorBlocks, classGroupBlocks, prefsByProf, rng)
                    + 50;

            if (score > bestScore) {
                bestScore = score;
                bestPair = pair;
            }
        }

        if (bestPair == null) {
            return false;
        }

        for (SlotSnap slot : List.of(bestPair.first, bestPair.second)) {
            placeEntry(slot, unit, classGroupBlocks, professorBlocks,
                    subjectDayCount, classGroupDayCount, entries);
        }

        return true;
    }

    // ========================= PLACE / REMOVE =========================

    private void placeEntry(
            SlotSnap slot,
            SchedulingUnit unit,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            List<PlacedEntry> entries) {

        entries.add(new PlacedEntry(
                slot, unit.classGroup, unit.subjectId, unit.subjectName, unit.professors, false));

        TimeBlock block = new TimeBlock(slot.dayOfWeek(), slot.startTime(), slot.endTime());

        classGroupBlocks
                .computeIfAbsent(unit.classGroup.id(), k -> new ArrayList<>())
                .add(block);

        for (ProfSnap prof : unit.professors) {
            professorBlocks
                    .computeIfAbsent(prof.id(), k -> new ArrayList<>())
                    .add(block);
        }

        String subjDayKey = unit.classGroup.id() + "-" + unit.subjectId + "-" + slot.dayOfWeek();
        subjectDayCount.merge(subjDayKey, 1, Integer::sum);

        String cgDayKey = unit.classGroup.id() + "-" + slot.dayOfWeek();
        classGroupDayCount.merge(cgDayKey, 1, Integer::sum);
    }

    private void removeEntry(
            PlacedEntry entry,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount,
            List<PlacedEntry> entries) {

        entries.remove(entry);

        SlotSnap slot = entry.slot();
        TimeBlock block = new TimeBlock(slot.dayOfWeek(), slot.startTime(), slot.endTime());

        List<TimeBlock> cgBlocks = classGroupBlocks.get(entry.classGroup().id());
        if (cgBlocks != null) {
            cgBlocks.remove(block);
        }

        for (ProfSnap prof : entry.professors()) {
            List<TimeBlock> pBlocks = professorBlocks.get(prof.id());
            if (pBlocks != null) {
                pBlocks.remove(block);
            }
        }

        String subjDayKey = entry.classGroup().id() + "-" + entry.subjectId() + "-" + slot.dayOfWeek();
        subjectDayCount.merge(subjDayKey, -1, Integer::sum);

        String cgDayKey = entry.classGroup().id() + "-" + slot.dayOfWeek();
        classGroupDayCount.merge(cgDayKey, -1, Integer::sum);
    }

    private void removeLastEntry(
            List<PlacedEntry> entries,
            Map<Long, List<TimeBlock>> classGroupBlocks,
            Map<Long, List<TimeBlock>> professorBlocks,
            Map<String, Integer> subjectDayCount,
            Map<String, Integer> classGroupDayCount) {
        if (entries.isEmpty()) {
            return;
        }
        PlacedEntry last = entries.getLast();
        removeEntry(last, classGroupBlocks, professorBlocks,
                subjectDayCount, classGroupDayCount, entries);
    }

    // ========================= PREFERENCE COUNTING =========================

    private int countPreferencesMatched(
            List<PlacedEntry> entries,
            Map<Long, List<PrefSnap>> prefsByProf) {
        Map<Long, List<PlacedEntry>> entriesByProf = new HashMap<>();
        for (PlacedEntry entry : entries) {
            for (ProfSnap prof : entry.professors()) {
                entriesByProf.computeIfAbsent(prof.id(), k -> new ArrayList<>()).add(entry);
            }
        }

        int satisfied = 0;
        for (var mapEntry : prefsByProf.entrySet()) {
            List<PlacedEntry> profEntries = entriesByProf.getOrDefault(mapEntry.getKey(), List.of());
            for (PrefSnap pref : mapEntry.getValue()) {
                boolean hasMatch = profEntries.stream()
                        .anyMatch(e -> matchesPreference(pref, e.slot(), e.subjectId()));
                if ((pref.type() == PreferenceType.PREFERRED && hasMatch)
                        || (pref.type() == PreferenceType.AVOID && !hasMatch)) {
                    satisfied++;
                }
            }
        }
        return satisfied;
    }

    private boolean matchesPreference(PrefSnap pref, SlotSnap slot, long subjectId) {
        boolean matchDay = pref.dayOfWeek() == 0 || pref.dayOfWeek() == slot.dayOfWeek();
        if (!matchDay) {
            return false;
        }
        if (pref.subjectId() != null && pref.subjectId() != subjectId) {
            return false;
        }
        if (pref.startTime() == null || pref.endTime() == null) {
            return true;
        }
        return pref.startTime().isBefore(slot.endTime())
                && pref.endTime().isAfter(slot.startTime());
    }

    private int countAvailableSlots(SchedulingUnit unit, Map<Long, List<TimeBlock>> unavailByProf) {
        int count = 0;
        for (SlotSnap s : unit.eligibleSlots) {
            boolean blocked = false;
            for (ProfSnap p : unit.professors) {
                List<TimeBlock> unavails = unavailByProf.getOrDefault(p.id(), List.of());
                for (TimeBlock u : unavails) {
                    if (u.overlaps(s.dayOfWeek(), s.startTime(), s.endTime())) {
                        blocked = true;
                        break;
                    }
                }
                if (blocked) break;
            }
            if (!blocked) count++;
        }
        return count;
    }

    // ========================= HELPERS =========================

    private Map<Long, List<TimeBlock>> buildUnavailabilityMap(List<UnavailSnap> all) {
        Map<Long, List<TimeBlock>> map = new HashMap<>();
        for (UnavailSnap u : all) {
            long profId = u.professorId();
            if (u.dayOfWeek() == 0) {
                for (int day = 1; day <= 7; day++) {
                    map.computeIfAbsent(profId, k -> new ArrayList<>())
                            .add(new TimeBlock(day, u.startTime(), u.endTime()));
                }
            } else {
                map.computeIfAbsent(profId, k -> new ArrayList<>())
                        .add(new TimeBlock(u.dayOfWeek(), u.startTime(), u.endTime()));
            }
        }
        return map;
    }

    private UnitBuildResult buildSchedulingUnits(
            List<DemandSnap> allDemands,
            Map<ShiftType, List<SlotSnap>> timeslotsByShift,
            List<PlacedEntry> lockedEntries) {
        Map<String, Integer> lockedCounts = new HashMap<>();
        for (PlacedEntry locked : lockedEntries) {
            String key = locked.classGroup().id() + "-" + locked.subjectId();
            lockedCounts.merge(key, 1, Integer::sum);
        }

        List<SchedulingUnit> units = new ArrayList<>();
        int skippedLessons = 0;
        for (DemandSnap demand : allDemands) {
            String lockKey = demand.classGroup().id() + "-" + demand.subjectId();
            int alreadyLocked = lockedCounts.getOrDefault(lockKey, 0);
            int qty = Math.max(0, demand.quantityPerWeek() - alreadyLocked);
            if (qty == 0) {
                continue;
            }
            if (demand.professors().isEmpty()) {
                log.warn("Demanda #{} '{}' sem professores — ignorada ({} aulas)",
                        demand.id(), demand.subjectName(), qty);
                skippedLessons += qty;
                continue;
            }

            ClassSnap cg = demand.classGroup();
            List<ProfSnap> profs = demand.professors();
            List<SlotSnap> eligible = timeslotsByShift.getOrDefault(cg.shiftType(), List.of());

            if (eligible.isEmpty()) {
                log.warn("Turma '{}' ({}) sem timeslots disponíveis ({} aulas ignoradas)",
                        cg.name(), cg.shiftType(), qty);
                skippedLessons += qty;
                continue;
            }

            if (demand.allowDoubleLesson() && qty >= 2) {
                int doubles = qty / 2;
                int singles = qty % 2;
                for (int i = 0; i < doubles; i++) {
                    units.add(new SchedulingUnit(
                            demand.subjectId(), demand.subjectName(), cg, profs, eligible, true));
                }
                for (int i = 0; i < singles; i++) {
                    units.add(new SchedulingUnit(
                            demand.subjectId(), demand.subjectName(), cg, profs, eligible, false));
                }
            } else {
                for (int i = 0; i < qty; i++) {
                    units.add(new SchedulingUnit(
                            demand.subjectId(), demand.subjectName(), cg, profs, eligible, false));
                }
            }
        }
        return new UnitBuildResult(units, skippedLessons);
    }

    private String buildReport(AttemptResult result) {
        StringBuilder details = new StringBuilder();
        details.append(String.format("Alocadas: %d | Nao alocadas: %d",
                result.scheduled, result.unscheduled));

        if (result.preferencesTotal > 0) {
            details.append(String.format(" | Preferências atendidas: %d",
                    result.preferencesRespected));
        }

        if (!result.perClassCount.isEmpty()) {
            details.append("\n\nPor turma:");
            result.perClassCount.entrySet().stream()
                    .sorted(Map.Entry.comparingByKey())
                    .forEach(e -> details.append(
                            String.format("\n  %s: %d aulas", e.getKey(), e.getValue())));
        }

        if (!result.conflicts.isEmpty()) {
            details.append("\n\nAulas não alocadas (motivos):");
            for (ConflictReason c : result.conflicts) {
                details.append(String.format("\n\n  %s — Turma %s (Prof: %s)%s",
                        c.subjectName, c.classGroupName,
                        String.join(", ", c.professorNames),
                        c.isDouble ? " [aula dupla]" : ""));
                for (String reason : c.reasons) {
                    details.append("\n    - ").append(reason);
                }
            }
        }

        return details.toString();
    }
}
