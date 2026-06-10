package com.enterprise.gateway.model;

public class LogRecord {
    private String timestamp;
    private String correlationId;
    private String transactionId;
    private String service;
    private String server;
    private String instance;
    private String logLevel;
    private String message;

    public LogRecord() {}

    public LogRecord(String timestamp, String correlationId, String transactionId, String service,
                      String server, String instance, String logLevel, String message) {
        this.timestamp = timestamp;
        this.correlationId = correlationId;
        this.transactionId = transactionId;
        this.service = service;
        this.server = server;
        this.instance = instance;
        this.logLevel = logLevel;
        this.message = message;
    }

    public String getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(String timestamp) {
        this.timestamp = timestamp;
    }

    public String getCorrelationId() {
        return correlationId;
    }

    public void setCorrelationId(String correlationId) {
        this.correlationId = correlationId;
    }

    public String getTransactionId() {
        return transactionId;
    }

    public void setTransactionId(String transactionId) {
        this.transactionId = transactionId;
    }

    public String getService() {
        return service;
    }

    public void setService(String service) {
        this.service = service;
    }

    public String getServer() {
        return server;
    }

    public void setServer(String server) {
        this.server = server;
    }

    public String getInstance() {
        return instance;
    }

    public void setInstance(String instance) {
        this.instance = instance;
    }

    public String getLogLevel() {
        return logLevel;
    }

    public void setLogLevel(String logLevel) {
        this.logLevel = logLevel;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
