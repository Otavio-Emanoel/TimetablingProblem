package com.etec.timetabling;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import com.etec.timetabling.web.SummaryController;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class EndToEndWorkflowTests {

    @LocalServerPort
    private int port;

    @Autowired
    private SummaryController summaryController;

    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .build();

    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void cleanDb() {
        summaryController.resetAll();
    }

    private String url(String path) {
        return "http://localhost:" + port + path;
    }

    private HttpResponse<String> getText(String path) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(url(path)))
            .GET()
            .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private HttpResponse<byte[]> getBytes(String path) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(url(path)))
            .GET()
            .build();
        return http.send(req, HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpResponse<String> sendJson(String method, String path, String jsonBody) throws Exception {
        HttpRequest.BodyPublisher body = jsonBody == null
            ? HttpRequest.BodyPublishers.noBody()
            : HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8);
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(url(path)))
            .header("Content-Type", "application/json")
            .method(method, body)
            .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    @Test
    void fullEndToEndWorkflowOverHttpPassesAllChecks() throws Exception {
        // 1. Health check
        HttpResponse<String> healthRes = getText("/api/health");
        assertThat(healthRes.statusCode()).isEqualTo(200);
        JsonNode healthJson = objectMapper.readTree(healthRes.body());
        assertThat(healthJson.get("database").asString()).isEqualTo("UP");

        // 2. Presets + Seed etec-oficial
        HttpResponse<String> presetsRes = getText("/api/seed/presets");
        assertThat(presetsRes.statusCode()).isEqualTo(200);
        assertThat(presetsRes.body()).contains("etec-oficial", "simples");

        HttpResponse<String> seedRes = sendJson("POST", "/api/seed/etec-oficial?reset=true", "");
        assertThat(seedRes.statusCode()).isEqualTo(200);
        JsonNode seedJson = objectMapper.readTree(seedRes.body());
        assertThat(seedJson.get("classGroupsTotal").asInt()).isEqualTo(12);
        assertThat(seedJson.get("professorsTotal").asInt()).isEqualTo(33);

        // 3. Pre-solver diagnostics
        HttpResponse<String> diagRes = getText("/api/solver/diagnostico");
        assertThat(diagRes.statusCode()).isEqualTo(200);
        JsonNode diagJson = objectMapper.readTree(diagRes.body());
        assertThat(diagJson.get("feasible").asBoolean()).isTrue();

        // 4. Asynchronous solver execution with options & polling
        HttpResponse<String> startRes = sendJson(
            "POST",
            "/api/solver/iniciar",
            """
            {"maxAttempts": 25, "seed": 42, "preserveLocked": true, "optimizeWindows": true}
            """
        );
        assertThat(startRes.statusCode()).isEqualTo(200);

        String finalStatus = "";
        JsonNode statusJson = null;
        long deadline = System.currentTimeMillis() + 30_000;
        while (System.currentTimeMillis() < deadline) {
            HttpResponse<String> pollRes = getText("/api/solver/status");
            assertThat(pollRes.statusCode()).isEqualTo(200);
            statusJson = objectMapper.readTree(pollRes.body());
            finalStatus = statusJson.get("status").asString();
            if ("COMPLETED".equals(finalStatus) || "ERROR".equals(finalStatus) || "CANCELLED".equals(finalStatus)) {
                break;
            }
            Thread.sleep(150);
        }
        assertThat(finalStatus).isEqualTo("COMPLETED");
        assertThat(statusJson.get("unscheduled").asInt()).isZero();
        assertThat(statusJson.get("scheduled").asInt()).isGreaterThan(0);

        // 5. Audit quality checks
        HttpResponse<String> auditRes = getText("/api/grade/auditoria");
        assertThat(auditRes.statusCode()).isEqualTo(200);
        JsonNode auditJson = objectMapper.readTree(auditRes.body());
        assertThat(auditJson.get("professorConflicts")).isEmpty();
        assertThat(auditJson.get("unavailabilityViolations")).isEmpty();
        assertThat(auditJson.get("missingDemands")).isEmpty();
        assertThat(auditJson.get("qualityScore").asInt()).isGreaterThan(0);

        // 6. Lock toggle & move validation via real HTTP endpoints
        HttpResponse<String> allGradesRes = getText("/api/grade/todas");
        assertThat(allGradesRes.statusCode()).isEqualTo(200);
        JsonNode allGradesJson = objectMapper.readTree(allGradesRes.body());
        JsonNode firstClass = allGradesJson.iterator().next();
        long classGroupId = firstClass.get("id").asLong();
        JsonNode firstEntry = firstClass.get("entries").get(0);
        JsonNode secondEntry = firstClass.get("entries").get(1);
        long entryId = firstEntry.get("id").asLong();

        HttpResponse<String> lockRes = sendJson("PATCH", "/api/grade/entry/" + entryId + "/lock", "{\"locked\":true}");
        assertThat(lockRes.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(lockRes.body()).get("locked").asBoolean()).isTrue();

        HttpResponse<String> unlockRes = sendJson("PATCH", "/api/grade/entry/" + entryId + "/lock", "{\"locked\":false}");
        assertThat(unlockRes.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(unlockRes.body()).get("locked").asBoolean()).isFalse();

        String moveBody = objectMapper.writeValueAsString(java.util.Map.of(
            "classGroupId", classGroupId,
            "fromDay", firstEntry.get("dayOfWeek").asInt(),
            "fromStartTime", firstEntry.get("startTime").asString(),
            "toDay", secondEntry.get("dayOfWeek").asInt(),
            "toStartTime", secondEntry.get("startTime").asString(),
            "force", false
        ));
        HttpResponse<String> validateMoveRes = sendJson("POST", "/api/grade/validar-movimento", moveBody);
        assertThat(validateMoveRes.statusCode()).isEqualTo(200);
        assertThat(objectMapper.readTree(validateMoveRes.body()).has("allowed")).isTrue();

        // 7. Analytics endpoints
        assertThat(getText("/api/analytics/overview").statusCode()).isEqualTo(200);
        assertThat(getText("/api/analytics/professors/workload").statusCode()).isEqualTo(200);
        assertThat(getText("/api/analytics/subjects/themes").statusCode()).isEqualTo(200);
        assertThat(getText("/api/analytics/availability-matrix").statusCode()).isEqualTo(200);

        // 8. PDF and CSV export checks
        HttpResponse<byte[]> pdfAllRes = getBytes("/api/export/pdf/todas");
        assertThat(pdfAllRes.statusCode()).isEqualTo(200);
        assertThat(new String(pdfAllRes.body(), 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        HttpResponse<byte[]> pdfProfsRes = getBytes("/api/export/pdf/professores");
        assertThat(pdfProfsRes.statusCode()).isEqualTo(200);
        assertThat(new String(pdfProfsRes.body(), 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");

        HttpResponse<String> csvAllRes = getText("/api/export/csv/todas");
        assertThat(csvAllRes.statusCode()).isEqualTo(200);
        assertThat(csvAllRes.body()).isNotBlank();

        // 9. Backup export & import roundtrip
        HttpResponse<String> backupRes = getText("/api/backup");
        assertThat(backupRes.statusCode()).isEqualTo(200);
        HttpResponse<String> restoreRes = sendJson("POST", "/api/backup", backupRes.body());
        assertThat(restoreRes.statusCode()).isEqualTo(200);
        JsonNode restoreJson = objectMapper.readTree(restoreRes.body());
        assertThat(restoreJson.get("classGroups").asInt()).isEqualTo(12);
        assertThat(restoreJson.get("professors").asInt()).isEqualTo(33);
        assertThat(restoreJson.get("scheduleEntries").asInt()).isGreaterThan(0);
    }
}
