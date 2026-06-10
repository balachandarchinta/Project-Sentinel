package com.enterprise.logagent.model;

import java.io.Serializable;

public class FileOffsetPointer implements Serializable {
    private static final long serialVersionUID = 1L;

    private String fileName;
    private long byteOffset;
    private int recordLength;
    private long timestamp;

    public FileOffsetPointer() {}

    public FileOffsetPointer(String fileName, long byteOffset, int recordLength, long timestamp) {
        this.fileName = fileName;
        this.byteOffset = byteOffset;
        this.recordLength = recordLength;
        this.timestamp = timestamp;
    }

    public String getFileName() {
        return fileName;
    }

    public void setFileName(String fileName) {
        this.fileName = fileName;
    }

    public long getByteOffset() {
        return byteOffset;
    }

    public void setByteOffset(long byteOffset) {
        this.byteOffset = byteOffset;
    }

    public int getRecordLength() {
        return recordLength;
    }

    public void setRecordLength(int recordLength) {
        this.recordLength = recordLength;
    }

    public long getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(long timestamp) {
        this.timestamp = timestamp;
    }

    @Override
    public String toString() {
        return "FileOffsetPointer{" +
                "fileName='" + fileName + '\'' +
                ", byteOffset=" + byteOffset +
                ", recordLength=" + recordLength +
                ", timestamp=" + timestamp +
                '}';
    }
}
