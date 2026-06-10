package com.enterprise.logagent.controller;

import com.enterprise.logagent.indexer.MapDbIndexManager;
import com.enterprise.logagent.model.FileOffsetPointer;
import com.enterprise.logagent.service.LogFileReaderService;
import com.enterprise.logagent.service.LogParserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
public class AgentSearchController {

    private final MapDbIndexManager indexManager;
    private final LogFileReaderService fileReaderService;
    private final LogParserService parserService;

    @Value("${agent.server.name:APP01}")
    private String serverName;

    @Autowired
    public AgentSearchController(MapDbIndexManager indexManager,
                                 LogFileReaderService fileReaderService,
                                 LogParserService parserService) {
        this.indexManager = indexManager;
        this.fileReaderService = fileReaderService;
        this.parserService = parserService;
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> health = new HashMap<>();
        health.put("status", "UP");
        health.put("serverName", serverName);
        health.put("agentVersion", "1.0.0");
        health.put("timestamp", new Date());
        return ResponseEntity.ok(health);
    }

    @PostMapping("/api/v1/agent/search")
    public ResponseEntity<List<Map<String, Object>>> search(@RequestBody SearchRequest request) {
        List<FileOffsetPointer> pointers = indexManager.getOffsets(
                request.getSearchField(),
                request.getSearchValue()
        );

        List<Map<String, Object>> results = new ArrayList<>();
        int limit = request.getLimit() != null ? request.getLimit() : 1000;
        int count = 0;

        for (FileOffsetPointer pointer : pointers) {
            if (count >= limit) break;

            // Apply timestamp filters (in Epoch Ms)
            if (request.getStartTime() != null && pointer.getTimestamp() < request.getStartTime()) {
                continue;
            }
            if (request.getEndTime() != null && pointer.getTimestamp() > request.getEndTime()) {
                continue;
            }

            String logLine = fileReaderService.readLogRecord(
                    pointer.getFileName(),
                    pointer.getByteOffset(),
                    pointer.getRecordLength()
            );

            if (logLine != null) {
                Map<String, Object> record = parserService.parseLine(logLine);
                if (!record.isEmpty()) {
                    // Check log level filter
                    if (request.getLogLevel() != null && !request.getLogLevel().equalsIgnoreCase((String) record.get("logLevel"))) {
                        continue;
                    }
                    results.add(record);
                    count++;
                }
            }
        }

        // Sort results chronologically
        results.sort((a, b) -> {
            String tsA = (String) a.get("timestamp");
            String tsB = (String) b.get("timestamp");
            if (tsA == null || tsB == null) return 0;
            return tsA.compareTo(tsB);
        });

        return ResponseEntity.ok(results);
    }

    public static class SearchRequest {
        private String searchField;
        private String searchValue;
        private Long startTime;
        private Long endTime;
        private String logLevel;
        private Integer limit;

        public String getSearchField() {
            return searchField;
        }

        public void setSearchField(String searchField) {
            this.searchField = searchField;
        }

        public String getSearchValue() {
            return searchValue;
        }

        public void setSearchValue(String searchValue) {
            this.searchValue = searchValue;
        }

        public Long getStartTime() {
            return startTime;
        }

        public void setStartTime(Long startTime) {
            this.startTime = startTime;
        }

        public Long getEndTime() {
            return endTime;
        }

        public void setEndTime(Long endTime) {
            this.endTime = endTime;
        }

        public String getLogLevel() {
            return logLevel;
        }

        public void setLogLevel(String logLevel) {
            this.logLevel = logLevel;
        }

        public Integer getLimit() {
            return limit;
        }

        public void setLimit(Integer limit) {
            this.limit = limit;
        }
    }
}
