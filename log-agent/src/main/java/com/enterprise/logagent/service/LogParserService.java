package com.enterprise.logagent.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.Map;

@Service
public class LogParserService {
    private static final Logger logger = LoggerFactory.getLogger(LogParserService.class);
    private final ObjectMapper objectMapper = new ObjectMapper();

    public Map<String, Object> parseLine(String line) {
        if (line == null || line.trim().isEmpty()) {
            return Collections.emptyMap();
        }
        try {
            return objectMapper.readValue(line, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            // Gracefully handle raw or malformed logs
            logger.debug("Non-JSON log line skipped: {}", line);
            return Collections.emptyMap();
        }
    }
}
