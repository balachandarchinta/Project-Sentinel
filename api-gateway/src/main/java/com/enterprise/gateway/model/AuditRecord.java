package com.enterprise.gateway.model;

import java.util.Date;

public class AuditRecord {
    private Date timestamp;
    private String userId;
    private String criteria;
    private int resultsCount;
    private String action;

    public AuditRecord() {}

    public AuditRecord(Date timestamp, String userId, String criteria, int resultsCount, String action) {
        this.timestamp = timestamp;
        this.userId = userId;
        this.criteria = criteria;
        this.resultsCount = resultsCount;
        this.action = action;
    }

    public Date getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(Date timestamp) {
        this.timestamp = timestamp;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getCriteria() {
        return criteria;
    }

    public void setCriteria(String criteria) {
        this.criteria = criteria;
    }

    public int getResultsCount() {
        return resultsCount;
    }

    public void setResultsCount(int resultsCount) {
        this.resultsCount = resultsCount;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }
}
