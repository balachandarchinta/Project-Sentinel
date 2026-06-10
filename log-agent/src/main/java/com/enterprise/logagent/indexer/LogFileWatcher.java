package com.enterprise.logagent.indexer;

import com.enterprise.logagent.model.FileOffsetPointer;
import com.enterprise.logagent.service.LogParserService;
import org.mapdb.DB;
import org.mapdb.HTreeMap;
import org.mapdb.Serializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.GZIPInputStream;

@Component
public class LogFileWatcher {
    private static final Logger logger = LoggerFactory.getLogger(LogFileWatcher.class);

    private final MapDbIndexManager indexManager;
    private final LogParserService parserService;
    private final DB db;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Value("${agent.log.dir:./logs}")
    private String logDir;

    @Value("${agent.log.pattern:app.log}")
    private String logPattern;

    @Autowired
    public LogFileWatcher(MapDbIndexManager indexManager, LogParserService parserService, DB db) {
        this.indexManager = indexManager;
        this.parserService = parserService;
        this.db = db;
    }

    private HTreeMap<String, Long> getMetadataMap() {
        return db.hashMap("fileMetadata")
                .keySerializer(Serializer.STRING)
                .valueSerializer(Serializer.LONG)
                .createOrOpen();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void startIndexing() {
        executor.submit(() -> {
            logger.info("Initializing log indexing from folder: {}", logDir);
            scanAndIndex();
            tailActiveLog();
        });
    }

    @Scheduled(fixedDelay = 60000) // Scan for rotated files every minute
    public void scanAndIndex() {
        File folder = new File(logDir);
        if (!folder.exists() || !folder.isDirectory()) {
            logger.warn("Log directory does not exist: {}", folder.getAbsolutePath());
            return;
        }

        File[] files = folder.listFiles((dir, name) -> name.startsWith(logPattern));
        if (files == null) return;

        Set<String> activeFileNames = new HashSet<>();
        for (File file : files) {
            activeFileNames.add(file.getName());
            try {
                indexFile(file);
            } catch (Exception e) {
                logger.error("Error indexing file: {}", file.getName(), e);
            }
        }
        // Prune indexes for deleted files
        indexManager.pruneFileReferences(activeFileNames);
    }

    private void indexFile(File file) throws IOException {
        String fileName = file.getName();
        HTreeMap<String, Long> metadata = getMetadataMap();
        long lastOffset = metadata.getOrDefault(fileName, 0L);

        long fileLength = file.length();
        if (fileLength <= lastOffset) {
            // Already fully indexed, or rotated file unchanged
            return;
        }

        logger.info("Indexing file: {} from offset {} (length: {})", fileName, lastOffset, fileLength);

        if (fileName.endsWith(".gz")) {
            indexGzipFile(file, lastOffset);
        } else {
            indexRegularFile(file, lastOffset);
        }
    }

    private void indexRegularFile(File file, long startOffset) throws IOException {
        String fileName = file.getName();
        try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
            raf.seek(startOffset);
            long byteOffset = startOffset;
            String line;
            Map<String, Map<String, FileOffsetPointer>> batch = new HashMap<>();

            while ((line = raf.readLine()) != null) {
                // raf.readLine() reads bytes as ISO-8859-1. Convert back to UTF-8.
                byte[] lineBytes = line.getBytes(StandardCharsets.ISO_8859_1);
                int recordLen = lineBytes.length + 1; // +1 for the newline character
                String utf8Line = new String(lineBytes, StandardCharsets.UTF_8);

                processLine(utf8Line, fileName, byteOffset, recordLen, batch);

                byteOffset += recordLen;
            }

            if (!batch.isEmpty()) {
                indexManager.addIndexesBatch(batch);
            }
            
            getMetadataMap().put(fileName, byteOffset);
            db.commit();
        }
    }

    private void indexGzipFile(File file, long startOffset) throws IOException {
        String fileName = file.getName();
        try (InputStream fileIn = new FileInputStream(file);
             InputStream gzippedIn = new GZIPInputStream(fileIn);
             BufferedReader reader = new BufferedReader(new InputStreamReader(gzippedIn, StandardCharsets.UTF_8))) {

            long byteOffset = 0;
            String line;
            Map<String, Map<String, FileOffsetPointer>> batch = new HashMap<>();

            while ((line = reader.readLine()) != null) {
                byte[] lineBytes = line.getBytes(StandardCharsets.UTF_8);
                int recordLen = lineBytes.length + 1; // Approximate newline

                if (byteOffset >= startOffset) {
                    processLine(line, fileName, byteOffset, recordLen, batch);
                }

                byteOffset += recordLen;
            }

            if (!batch.isEmpty()) {
                indexManager.addIndexesBatch(batch);
            }
            
            getMetadataMap().put(fileName, byteOffset);
            db.commit();
        }
    }

    private void processLine(String line, String fileName, long offset, int length,
                             Map<String, Map<String, FileOffsetPointer>> batch) {
        Map<String, Object> logFields = parserService.parseLine(line);
        if (logFields.isEmpty()) return;

        Object tsObj = logFields.get("timestamp");
        long timestamp = System.currentTimeMillis();
        if (tsObj instanceof String) {
            try {
                timestamp = java.time.Instant.parse((String) tsObj).toEpochMilli();
            } catch (Exception ignored) {
                // Fallback to current system time
            }
        }

        FileOffsetPointer pointer = new FileOffsetPointer(fileName, offset, length, timestamp);

        for (String indexName : indexManager.getSupportedIndexes()) {
            Object value = logFields.get(indexName);
            if (value != null && !value.toString().trim().isEmpty()) {
                batch.computeIfAbsent(indexName, k -> new HashMap<>())
                     .put(value.toString(), pointer);
            }
        }
    }

    private void tailActiveLog() {
        File activeLog = new File(logDir, logPattern);
        logger.info("Starting tailer on active log: {}", activeLog.getAbsolutePath());

        while (!Thread.currentThread().isInterrupted()) {
            try {
                if (activeLog.exists()) {
                    HTreeMap<String, Long> metadata = getMetadataMap();
                    long lastOffset = metadata.getOrDefault(logPattern, 0L);
                    long length = activeLog.length();

                    if (length > lastOffset) {
                        indexRegularFile(activeLog, lastOffset);
                    }
                }
                Thread.sleep(2000); // Poll every 2 seconds for active log
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                break;
            } catch (Exception e) {
                logger.error("Error tailing active log", e);
                try {
                    Thread.sleep(5000);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                }
            }
        }
    }
}
