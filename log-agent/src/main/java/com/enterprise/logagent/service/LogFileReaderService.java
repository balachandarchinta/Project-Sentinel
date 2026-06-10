package com.enterprise.logagent.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPInputStream;

@Service
public class LogFileReaderService {
    private static final Logger logger = LoggerFactory.getLogger(LogFileReaderService.class);

    @Value("${agent.log.dir:./logs}")
    private String logDir;

    public String readLogRecord(String fileName, long offset, int length) {
        File file = new File(logDir, fileName);
        if (!file.exists()) {
            logger.warn("Log file {} does not exist at path {}", fileName, file.getAbsolutePath());
            return null;
        }

        if (fileName.endsWith(".gz")) {
            return readFromGzipFile(file, offset, length);
        } else {
            return readFromRegularFile(file, offset, length);
        }
    }

    private String readFromRegularFile(File file, long offset, int length) {
        try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
            raf.seek(offset);
            byte[] buffer = new byte[length];
            raf.readFully(buffer);
            return new String(buffer, StandardCharsets.UTF_8);
        } catch (IOException e) {
            logger.error("Failed to read log from regular file: {}", file.getAbsolutePath(), e);
            return null;
        }
    }

    private String readFromGzipFile(File file, long offset, int length) {
        try (InputStream fileIn = new FileInputStream(file);
             InputStream gzippedIn = new GZIPInputStream(fileIn)) {
            
            // Skip offset bytes in the uncompressed stream
            long skipped = 0;
            while (skipped < offset) {
                long skipVal = gzippedIn.skip(offset - skipped);
                if (skipVal <= 0) {
                    int read = gzippedIn.read();
                    if (read == -1) {
                        break;
                    }
                    skipped++;
                } else {
                    skipped += skipVal;
                }
            }

            byte[] buffer = new byte[length];
            int bytesRead = 0;
            while (bytesRead < length) {
                int read = gzippedIn.read(buffer, bytesRead, length - bytesRead);
                if (read == -1) {
                    break;
                }
                bytesRead += read;
            }

            return new String(buffer, 0, bytesRead, StandardCharsets.UTF_8);
        } catch (IOException e) {
            logger.error("Failed to read log from gzip file: {}", file.getAbsolutePath(), e);
            return null;
        }
    }
}
