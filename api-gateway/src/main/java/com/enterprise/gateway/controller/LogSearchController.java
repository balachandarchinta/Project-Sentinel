package com.enterprise.gateway.controller;

import com.enterprise.gateway.model.LogRecord;
import com.enterprise.gateway.service.AuditService;
import com.enterprise.gateway.service.LogSearchCoordinator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.File;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class LogSearchController {

    private final LogSearchCoordinator coordinator;
    private final AuditService auditService;
    private final CacheManager cacheManager;

    @Autowired
    public LogSearchController(LogSearchCoordinator coordinator,
                               AuditService auditService,
                               CacheManager cacheManager) {
        this.coordinator = coordinator;
        this.auditService = auditService;
        this.cacheManager = cacheManager;
    }

    @GetMapping("/logs/search")
    public Mono<ResponseEntity<Map<String, Object>>> search(
            @RequestParam(required = false) String correlationId,
            @RequestParam(required = false) String transactionId,
            @RequestParam(required = false) String requestId,
            @RequestParam(required = false) String employeeId,
            @RequestParam(required = false) String policyNumber,
            @RequestParam(required = false) String claimNumber,
            @RequestParam(required = false) String logLevel,
            @RequestParam String startTime,
            @RequestParam String endTime,
            @RequestParam(defaultValue = "500") Integer limit,
            @RequestParam(defaultValue = "0") Integer page,
            @RequestParam(required = false, defaultValue = "false") Boolean isExport
    ) {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();

        // Detect search fields
        String searchField = null;
        String searchValue = null;
        if (correlationId != null) { searchField = "correlationId"; searchValue = correlationId; }
        else if (transactionId != null) { searchField = "transactionId"; searchValue = transactionId; }
        else if (requestId != null) { searchField = "requestId"; searchValue = requestId; }
        else if (employeeId != null) { searchField = "employeeId"; searchValue = employeeId; }
        else if (policyNumber != null) { searchField = "policyNumber"; searchValue = policyNumber; }
        else if (claimNumber != null) { searchField = "claimNumber"; searchValue = claimNumber; }

        if (searchField == null || searchValue == null) {
            Map<String, Object> err = new HashMap<>();
            err.put("error", "One business identifier (correlationId, transactionId, etc.) must be specified.");
            return Mono.just(ResponseEntity.badRequest().body(err));
        }

        // Convert ISO timestamps to milliseconds
        long startMs;
        long endMs;
        try {
            startMs = Instant.parse(startTime).toEpochMilli();
            endMs = Instant.parse(endTime).toEpochMilli();
        } catch (Exception e) {
            Map<String, Object> err = new HashMap<>();
            err.put("error", "Invalid startTime or endTime ISO-8601 format.");
            return Mono.just(ResponseEntity.badRequest().body(err));
        }

        Map<String, Object> agentParams = new HashMap<>();
        agentParams.put("searchField", searchField);
        agentParams.put("searchValue", searchValue);
        agentParams.put("startTime", startMs);
        agentParams.put("endTime", endMs);
        agentParams.put("logLevel", logLevel);
        agentParams.put("limit", limit);

        // Caffeine Caching
        String cacheKey = String.format("%s:%s:%d:%d:%s:%d", searchField, searchValue, startMs, endMs, logLevel, limit);
        Cache cache = cacheManager.getCache("logSearchCache");
        
        @SuppressWarnings("unchecked")
        List<LogRecord> cachedResults = cache != null ? cache.get(cacheKey, List.class) : null;

        Mono<List<LogRecord>> resultsMono;
        if (cachedResults != null) {
            resultsMono = Mono.just(cachedResults);
        } else {
            resultsMono = coordinator.coordinateSearch(agentParams)
                    .doOnNext(list -> {
                        if (cache != null) {
                            cache.put(cacheKey, list);
                        }
                    });
        }

        return resultsMono.map(results -> {
            int total = results.size();
            int startIdx = Math.min(page * limit, total);
            int endIdx = Math.min(startIdx + limit, total);
            List<LogRecord> paginated = results.subList(startIdx, endIdx);

            String action = isExport ? "EXPORT" : "SEARCH";
            auditService.logSearch(username, String.format("%s=%s", agentParams.get("searchField"), searchValue), total, action);

            Map<String, Object> response = new HashMap<>();
            response.put("totalCount", total);
            response.put("page", page);
            response.put("limit", limit);
            response.put("results", paginated);
            response.put("cached", cachedResults != null);
            return ResponseEntity.ok(response);
        });
    }

    @GetMapping("/agents/health")
    public Mono<ResponseEntity<List<Map<String, Object>>>> getAgentsHealth() {
        return Flux.fromIterable(coordinator.getAgentUrls())
                .flatMap(coordinator::checkAgentHealth)
                .collectList()
                .map(ResponseEntity::ok);
    }

    @GetMapping("/audit/logs")
    public ResponseEntity<List<String>> getAuditLogs() {
        List<String> auditLogs = new ArrayList<>();
        File file = new File("./data/audit.log");
        if (file.exists()) {
            try (BufferedReader reader = new BufferedReader(new FileReader(file))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    auditLogs.add(line);
                }
            } catch (Exception e) {
                // handle error
            }
        }
        return ResponseEntity.ok(auditLogs);
    }
}
