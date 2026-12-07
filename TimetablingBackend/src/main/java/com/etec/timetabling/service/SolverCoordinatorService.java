package com.etec.timetabling.service;

import com.etec.timetabling.service.SolverService.SolverOptions;
import com.etec.timetabling.web.SolverController.SolverStatusResponse;
import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Coordena a execução assíncrona do motor de otimização (solver),
 * garantindo exclusão mútua, executor dedicado, cancelamento cooperativo
 * e acompanhamento em tempo real de progresso.
 */
@Service
public class SolverCoordinatorService {

    private static final Logger log = LoggerFactory.getLogger(SolverCoordinatorService.class);

    private final SolverService solverService;
    private final ExecutorService executor;

    private final AtomicBoolean running = new AtomicBoolean(false);
    private final AtomicBoolean cancelRequested = new AtomicBoolean(false);
    private final AtomicReference<String> status = new AtomicReference<>("IDLE");
    private final AtomicReference<SolverService.SolverResult> lastResult = new AtomicReference<>(null);
    private final AtomicReference<String> errorMessage = new AtomicReference<>(null);
    private final AtomicInteger currentAttempt = new AtomicInteger(0);
    private final AtomicInteger totalAttempts = new AtomicInteger(SolverService.DEFAULT_MAX_ATTEMPTS);
    private final AtomicLong startedAtMs = new AtomicLong(0);
    private final AtomicLong finishedAtMs = new AtomicLong(0);

    public SolverCoordinatorService(SolverService solverService) {
        this.solverService = solverService;
        this.executor = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "etecflow-solver-worker");
            t.setDaemon(true);
            return t;
        });
    }

    @PreDestroy
    public void shutdown() {
        cancelRequested.set(true);
        executor.shutdownNow();
    }

    public boolean isRunning() {
        return running.get();
    }

    public SolverStatusResponse start() {
        return start(SolverOptions.defaults());
    }

    public SolverStatusResponse start(SolverOptions rawOptions) {
        if (!running.compareAndSet(false, true)) {
            return buildStatusResponse("RUNNING", "Solver já está rodando");
        }

        SolverOptions options = rawOptions != null ? rawOptions : SolverOptions.defaults();
        int effectiveMaxAttempts = options.effectiveMaxAttempts();

        cancelRequested.set(false);
        status.set("RUNNING");
        lastResult.set(null);
        errorMessage.set(null);
        currentAttempt.set(0);
        totalAttempts.set(effectiveMaxAttempts);
        startedAtMs.set(System.currentTimeMillis());
        finishedAtMs.set(0);

        executor.submit(() -> {
            try {
                log.info("--- SOLVER INICIADO EM BACKGROUND (maxAttempts={}, seed={}) ---",
                    effectiveMaxAttempts, options.seed());
                SolverService.SolverResult result = solverService.solve(
                    options,
                    cancelRequested,
                    (attempt, maxAttempts) -> {
                        currentAttempt.set(attempt);
                        totalAttempts.set(maxAttempts);
                    }
                );
                if (cancelRequested.get()) {
                    errorMessage.set("Execução cancelada pelo usuário.");
                    status.set("CANCELLED");
                    log.info("--- SOLVER CANCELADO ---");
                } else {
                    lastResult.set(result);
                    status.set("COMPLETED");
                    log.info("--- SOLVER FINALIZADO COM SUCESSO ---");
                }
            } catch (Exception e) {
                log.error("Solver falhou com erro", e);
                errorMessage.set("Falha ao processar a grade horaria. Verifique os dados cadastrados.");
                status.set("ERROR");
            } finally {
                finishedAtMs.set(System.currentTimeMillis());
                running.set(false);
            }
        });

        return buildStatusResponse("STARTED", null);
    }

    public SolverStatusResponse cancel() {
        if (!running.get()) {
            return getStatus();
        }
        cancelRequested.set(true);
        return buildStatusResponse("CANCELLING", "Cancelamento solicitado ao solver...");
    }

    public SolverStatusResponse getStatus() {
        return buildStatusResponse(status.get(), null);
    }

    private SolverStatusResponse buildStatusResponse(String effectiveStatus, String overrideDetails) {
        SolverService.SolverResult result = lastResult.get();
        Integer sch = result != null ? result.scheduled() : null;
        Integer unsch = result != null ? result.unscheduled() : null;
        String details = overrideDetails != null
            ? overrideDetails
            : (result != null ? result.details() : errorMessage.get());

        long elapsedMs = 0L;
        long start = startedAtMs.get();
        if (start > 0) {
            long end = finishedAtMs.get() > 0 ? finishedAtMs.get() : System.currentTimeMillis();
            elapsedMs = Math.max(0L, end - start);
        }

        return new SolverStatusResponse(
            effectiveStatus,
            Instant.now().toString(),
            sch,
            unsch,
            details,
            currentAttempt.get(),
            totalAttempts.get(),
            elapsedMs
        );
    }
}
