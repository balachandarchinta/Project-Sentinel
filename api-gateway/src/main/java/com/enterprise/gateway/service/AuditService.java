package com.enterprise.gateway.service;

import com.enterprise.gateway.model.AuditRecord;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.File;
import java.io.FileWriter;
import java.io.PrintWriter;
import java.util.Date;

@Service
public class AuditService {
    private static final Logger logger = LoggerFactory.getLogger(AuditService.class);
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${gateway.audit.file.path:./data/audit.log}")
    private String auditFilePath;

    public synchronized void logSearch(String userId, String criteria, int resultsCount, String action) {
        AuditRecord record = new AuditRecord(new Date(), userId, criteria, resultsCount, action);
        try {
            File file = new File(auditFilePath);
            File parentDir = file.getParentFile();
            if (parentDir != null && !parentDir.exists()) {
                parentDir.mkdirs();
            }
            try (PrintWriter pw = new PrintWriter(new FileWriter(file, true))) {
                pw.println(objectMapper.writeValueAsString(record));
            }
        } catch (Exception e) {
            logger.error("Failed to write to audit log!", e);
        }
    }
}
