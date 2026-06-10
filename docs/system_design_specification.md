# Enterprise Distributed Log Retrieval Platform - System Design Specification

This document details the architectural, component, and database-free indexing designs for the **Enterprise Distributed Log Retrieval Platform**. It provides a detailed, production-ready specification that fulfills all 18 deliverables.

---

## 1. High-Level Architecture Diagram

The system employs a decentralized **Scatter-Gather** pattern. The React Web UI communicates with a centralized Spring Boot API Gateway, which fans out search queries in parallel to lightweight Log Agents running locally on application servers. Logs remain strictly on their source servers.

```mermaid
graph TD
    subgraph Client Layer
        UI[React Web UI]
    end

    subgraph Gateway Layer
        GW[Spring Boot API Gateway]
        Cache[Caffeine & Redis Cache]
        Audit[Immutable Audit Logger]
        GW --> Cache
        GW --> Audit
    end

    subgraph Server APP01
        Agent1[Log Agent 1]
        Index1[(MapDB Local Index)]
        Log1[Active & Rotated Logs]
        Agent1 --> Index1
        Agent1 --> Log1
    end

    subgraph Server APP02
        Agent2[Log Agent 2]
        Index2[(MapDB Local Index)]
        Log2[Active & Rotated Logs]
        Agent2 --> Index2
        Agent2 --> Log2
    end

    subgraph Server APPN
        AgentN[Log Agent N]
        IndexN[(MapDB Local Index)]
        LogN[Active & Rotated Logs]
        AgentN --> IndexN
        AgentN --> LogN
    end

    UI <-- HTTPS / JWT --> GW
    GW <-- Parallel HTTPS / mTLS --> Agent1
    GW <-- Parallel HTTPS / mTLS --> Agent2
    GW <-- Parallel HTTPS / mTLS --> AgentN
```

---

## 2. Detailed Component Design

### API Gateway Components
1. **SearchController**: Exposes REST endpoints for search. It validates incoming parameters (e.g., date formats, query length) and enforces role-based access.
2. **SearchCoordinatorService**: Leverages Spring WebFlux `WebClient` to fan out requests to all registered Log Agents concurrently. It implements timeout handling, error mitigation, and aggregates results.
3. **LogAggregator & Merger**: Collects search responses, filters them, performs an in-memory N-way merge-sort on the log timestamps, and returns a paginated dataset.
4. **CacheManager**: Implements a two-tiered cache (Caffeine for local gateway memory, Redis for horizontal scalability of multiple Gateway instances).
5. **AuditService**: Writes an immutable audit record for every query, capturing the User ID, query parameters, timestamp, results count, and export actions.
6. **AgentRegistryService**: Reads active agent host lists from a configuration file, environment variables, or a lightweight service registry (e.g., Consul or Spring Cloud Discovery).

### Log Agent Components
1. **AgentController**: Exposes secure REST APIs to the Gateway (e.g., `/api/v1/agent/search`, `/health`).
2. **LogWatcher & Tailer**: Continuously monitors the directory containing application logs. Uses file-system events to detect rotation and modifications.
3. **LogParser**: Asynchronously parses JSON logs, validating structure and extracting indexes.
4. **EmbeddedIndexerEngine**: Writes entries to an embedded, transactional key-value store (**MapDB**).
5. **LogRetrieverService**: Performs local index lookup, translates results to file pointers, seeks to the byte offset, reads the log lines (decompressing `.gz` files on the fly if needed), and streams the result.

---

## 3. Log Agent Design

The Log Agent is a lightweight, low-footprint daemon running on each application server.

```text
+-----------------------------------------------------------------------------------+
| Log Agent Daemon                                                                  |
|                                                                                   |
|  +--------------------+      +--------------------+      +--------------------+   |
|  |   LogWatcher       | ---> |   LogParser        | ---> |  MapDB Indexer     |   |
|  |  (File Watcher)    |      |  (JSON Parsing)    |      | (Key -> Offsets)   |   |
|  +--------------------+      +--------------------+      +--------------------+   |
|                                                                                   |
|  +-----------------------------------------------------------------------------+   |
|  | AgentController (REST /api/v1/agent/search)                                 |   |
|  |  1. Authenticates Request via mTLS                                          |   |
|  |  2. Queries MapDB Index for ID (e.g. correlationId:ABC123)                  |   |
|  |  3. Receives Offsets: [ {file: app.log.1, offset: 1254, len: 182} ]         |   |
|  |  4. LogReader seeks directly to offsets & reads bytes                       |   |
|  |  5. Returns structured JSON log records                                      |   |
|  +-----------------------------------------------------------------------------+   |
+-----------------------------------------------------------------------------------+
```

### Key Agent Responsibilities:
- **Command Security**: It contains **no** shell command execution paths. Files are read exclusively via standard Java `RandomAccessFile` and `GZIPInputStream`.
- **Low Memory Overhead**: Files are never loaded fully into memory. Log lines are read by seeking to specific byte locations.
- **Resource Constraints**: Limits CPU usage by running indexing threads at lower priority and using throttled tailers.

---

## 4. Search Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as React Web UI
    participant GW as API Gateway
    participant Cache as Redis/Caffeine Cache
    participant Audit as Immutable Audit Log
    participant Agent1 as Log Agent 1 (APP01)
    participant Agent2 as Log Agent 2 (APP02)

    User->>UI: Submit Search (correlationId="ABC123")
    UI->>GW: GET /api/v1/logs/search?correlationId=ABC123 (JWT Token)
    GW->>GW: Validate JWT & Roles
    GW->>Cache: Check Cache (hash(query))
    alt Cache Hit
        Cache-->>GW: Return cached results
        GW->>UI: Return results (Fast Path)
    else Cache Miss
        GW->>GW: Fetch registered agents list (APP01, APP02)
        par GW to APP01
            GW->>Agent1: POST /api/v1/agent/search (Payload: correlationId="ABC123") [mTLS]
            Agent1->>Agent1: Query local MapDB index
            Agent1->>Agent1: Seek and read bytes from app.log
            Agent1-->>GW: Return matching logs JSON array
        and GW to APP02
            GW->>Agent2: POST /api/v1/agent/search (Payload: correlationId="ABC123") [mTLS]
            Agent2->>Agent2: Query local MapDB index
            Agent2->>Agent2: Seek and read bytes from app.log.1.gz
            Agent2-->>GW: Return matching logs JSON array
        end
        GW->>GW: Aggregate & Sort chronologically (N-way merge)
        GW->>Cache: Save results in Cache (TTL 15m)
        GW->>Audit: Log Audit Entry (User, Criteria, Records count)
        GW-->>UI: Return merged results JSON
        UI->>User: Render Log Grid & Timeline
    end
```

---

## 5. API Specifications

### 5.1. API Gateway Endpoints

#### Authentication
`POST /api/v1/auth/login`
- **Request Payload**:
  ```json
  {
    "username": "support_user",
    "password": "secure_password"
  }
  ```
- **Response**:
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "expiresIn": 3600,
    "roles": ["ROLE_SUPPORT"]
  }
  ```

#### Unified Search
`GET /api/v1/logs/search` (Requires JWT bearer token)
- **Query Parameters**:
  - `correlationId` (Optional, String)
  - `transactionId` (Optional, String)
  - `requestId` (Optional, String)
  - `employeeId` (Optional, String)
  - `policyNumber` (Optional, String)
  - `claimNumber` (Optional, String)
  - `startTime` (Required, ISO-8601 String, e.g., `2026-06-10T00:00:00Z`)
  - `endTime` (Required, ISO-8601 String)
  - `logLevel` (Optional, String)
  - `limit` (Optional, Integer, default `500`)
- **Response**:
  ```json
  {
    "totalCount": 2,
    "searchDurationMs": 420,
    "results": [
      {
        "timestamp": "2026-06-10T10:10:20Z",
        "correlationId": "ABC123",
        "transactionId": "TXN001",
        "service": "ClaimsService",
        "server": "APP01",
        "instance": "Claims-1",
        "logLevel": "INFO",
        "message": "Claim submitted successfully"
      },
      {
        "timestamp": "2026-06-10T10:10:22Z",
        "correlationId": "ABC123",
        "transactionId": "TXN001",
        "service": "PaymentService",
        "server": "APP02",
        "instance": "Payment-1",
        "logLevel": "INFO",
        "message": "Payment processing completed"
      }
    ]
  }
  ```

#### Health Status
`GET /api/v1/agents/health` (Requires Admin/Operations JWT token)
- **Response**:
  ```json
  [
    {
      "serverName": "APP01",
      "status": "UP",
      "agentVersion": "1.0.0",
      "lastHeartbeat": "2026-06-10T22:58:30Z",
      "logAvailability": {
        "app.log": "OK",
        "app.log.1": "OK"
      }
    },
    {
      "serverName": "APP02",
      "status": "DOWN",
      "agentVersion": "1.0.0",
      "lastHeartbeat": "2026-06-10T22:45:10Z",
      "logAvailability": {}
    }
  ]
  ```

---

### 5.2. Log Agent Endpoints

#### Agent Search
`POST /api/v1/agent/search` (Internal; Requires mTLS / Agent-Secret Header)
- **Request Payload**:
  ```json
  {
    "searchField": "correlationId",
    "searchValue": "ABC123",
    "startTime": "2026-06-10T00:00:00Z",
    "endTime": "2026-06-10T23:59:59Z",
    "logLevel": "INFO",
    "limit": 1000
  }
  ```
- **Response**:
  ```json
  [
    {
      "timestamp": "2026-06-10T10:10:20Z",
      "correlationId": "ABC123",
      "transactionId": "TXN001",
      "service": "ClaimsService",
      "server": "APP01",
      "instance": "Claims-1",
      "logLevel": "INFO",
      "message": "Claim submitted successfully"
    }
  ]
  ```

---

## 6. Security Architecture

### 6.1. UI to Gateway Security
- **Authentication**: JWT tokens generated via OpenID Connect (OIDC) provider or the internal Spring Security Authentication Provider.
- **Transport**: Strict HTTPS with TLS 1.3 only.
- **CSRF & CORS**: Configured to restrict origin requests solely to the authorized React domain. Cookies are secured via `SameSite=Strict` and `HttpOnly`.

### 6.2. Gateway to Agent Security
- **Mutual TLS (mTLS)**: Every Log Agent is provisioned with a local certificate truststore. The Gateway presents a client certificate during calls. Agents reject any non-mTLS requests.
- **Request Verification**: Signed payload header using a HMAC-SHA256 signature generated with an enterprise vault-rotated key to prevent replay attacks.

### 6.3. Role-Based Access Control (RBAC)
- **Support User**: Search and view logs. Export results up to 100 rows. No health dashboard write access.
- **Operations User**: View health metrics, run searches, export full log files.
- **Application Owner**: Search access restricted to specific instances/services they own (filtered dynamically at the Gateway layer).
- **Administrator**: Access to all endpoints, agent registration, configure audit settings.

---

## 7. Indexing Strategy

To make searches efficient without an external database, each Log Agent builds a local secondary index of the logs using **MapDB** (a fast, transactional, disk-backed Java database engine).

### Schema Structure
We create a multi-index lookup store mapping `BusinessIdentifier` to `FilePointer`.

```text
MapDB File: /var/log/agent/indexes.db
├── Index Map: "correlationId" -> Map<String, List<FileOffsetPointer>>
├── Index Map: "transactionId" -> Map<String, List<FileOffsetPointer>>
└── Index Map: "policyNumber"  -> Map<String, List<FileOffsetPointer>>
```

#### FileOffsetPointer Definition:
```java
public class FileOffsetPointer implements Serializable {
    private String fileName;    // e.g. "app.log.1" or "app.log.2.gz"
    private long byteOffset;    // e.g. 10485760 (Byte index in file)
    private int recordLength;   // e.g. 342 (Number of bytes to read)
    private long timestamp;     // Epoc ms for range pruning
}
```

### The Indexing Process:
1. **Parser Thread**: A single thread tails `app.log` using Apache Commons IO `Tailer`.
2. **Parsing & Extraction**: Reads lines, parses them as JSON:
   - If fields (`correlationId`, `policyNumber`, etc.) are found, a `FileOffsetPointer` is created.
   - Pointers are batched and written to MapDB.
3. **Log Rotation Event**:
   - When `app.log` rolls over to `app.log.1`, the parser updates the MapDB records changing the filename reference from `app.log` to `app.log.1` (or updates offsets if rotation writes from scratch).
   - Alternatively, when rotation is detected, the agent simply logs the event and continues indexing the new file, while maintaining pointers to historical files until they are pruned.
4. **Index Pruning**:
   - A cron runs every 1 hour to check if file files (like `app.log.4.gz`) have been purged by the system's log-rotation policy.
   - If a log file is missing, all index entries targeting that file are evicted from MapDB to prevent size bloat.

---

## 8. Performance Optimization Techniques

1. **Non-blocking parallel calls**: API Gateway uses WebFlux `Flux.flatMap` running on top of Netty to call 100+ agents concurrently without blocking threads.
2. **Direct Byte Seeking**: Agents do not scan files line-by-line. They fetch the pointer list from MapDB and call:
   ```java
   try (RandomAccessFile file = new RandomAccessFile(logFile, "r")) {
       file.seek(pointer.getByteOffset());
       byte[] bytes = new byte[pointer.getRecordLength()];
       file.readFully(bytes);
       return new String(bytes, StandardCharsets.UTF_8);
   }
   ```
3. **Compressed Streaming**: If the pointer targets a `.gz` file, the Agent uses a custom block-indexed GZIP reader, or streams from the file from the start using buffered streams if block index is not available. To optimize `.gz` file searching, we restrict search to file timestamps.
4. **Two-Level Caching**:
   - **Level 1 (In-Memory)**: Caffeine Cache at Gateway level (fast lookup for common correlation IDs).
   - **Level 2 (Distributed)**: Redis Cache shared between multiple Gateways.
5. **N-Way Merge Sort**: Instead of sorting the entire combined list in Java memory with collections sort, we use a streaming iterator priority-queue-based N-way merge-sort since results from individual agents are *already* sorted chronologically.

---

## 9. Deployment Architecture

Deployments are run containerized. Log Agents mount the host's log directory in read-only mode.

```yaml
# docker-compose.yml (Simulation Stack)
version: '3.8'
services:
  redis:
    image: redis:alpine
    ports:
      - "6379:6379"

  api-gateway:
    build: ./api-gateway
    ports:
      - "8080:8080"
    environment:
      - REDIS_HOST=redis
      - AGENT_LIST=http://app-server-01:8081,http://app-server-02:8081
    depends_on:
      - redis

  app-server-01:
    build: ./log-agent
    volumes:
      - /var/log/myapp:/var/log/app:ro
    ports:
      - "8081:8081"
    environment:
      - LOG_DIR=/var/log/app
      - SERVER_NAME=APP01
```

---

## 10. Database-Free Search Strategy

Since we cannot use a central database like Elasticsearch, we distribute the index itself:
- Each server holds its **own part of the index** (which is MapDB).
- The index database file is saved under `/var/log/agent/indexes.db` (usually less than 5% of the size of the actual logs, since it only stores 64-bit offsets and IDs).
- Log scanning during search is avoided. Looking up a Correlation ID `ABC123` is a fast B-Tree key lookup in MapDB. The MapDB returns file offset pointers.
- File reads are exact. For a log file of 10GB, a search for 5 matching logs reads exactly `5 * ~300 bytes = 1.5KB` of disk data, executing in less than 2 milliseconds on the server.

---

## 11. Scalability Approach for 100+ Servers

Executing parallel REST requests to 100+ servers can cause network congestion and Gateway memory exhaustion if not managed correctly.

```text
               [ API Gateway ]
                      |
        +-------------+-------------+  (WebFlux Non-Blocking Client)
        | (Limit Parallelism)       |
        v                           v
  Batch 1 (Agents 1-50)       Batch 2 (Agents 51-100)
  [==== Parallel ====]        [==== Parallel ====]
```

### Scalability Safeguards:
- **Parallelism Limiter (Max Concurrency)**: The API Gateway uses a reactive concurrency limiter (e.g., `flatmap(agent -> call(agent), 30)`) to limit simultaneous connection attempts to 30 at a time.
- **Client-Side Timeout**: Gateways set a hard timeout of `3 seconds` on agent calls. Slow agents are terminated early using WebFlux `.timeout(Duration.ofSeconds(3))`.
- **Circuit Breaker Pattern**: Incorporates **Resilience4j**. If an Agent fails 3 times consecutively, its circuit opens, and the Gateway immediately skips calling it, logging a health warning.
- **Pagination Capping**: The Gateway requests a maximum of `1000` records per agent. This avoids buffer overflows.

---

## 12. Production Readiness Checklist

- [ ] **mTLS Certificate Rotation**: Integrate certificates with HashiCorp Vault or cert-manager.
- [ ] **Agent Resource Capping**: Set CPU/Memory resource limits in Docker (`cpus: "0.5"`, `memory: 512m`).
- [ ] **Audit Trail Storage**: Write audit logs to write-once-read-many (WORM) storage or route to secure syslog.
- [ ] **MapDB Disk Compression**: Enable MapDB store compression to reduce index footprint.
- [ ] **Prometheus Exporters**: Expose Gateway and Agent JVM metrics to Prometheus server.
- [ ] **Log Rotation Sync**: Ensure log rotation policies on servers are aligned with Agent index-pruning tasks.
- [ ] **Alerting Thresholds**: Configure alerts for Agent CPU usage > 80% or Agent status = DOWN in the dashboard.

---

## 13. Sample Code Structure

Detailed mapping of the Java code packages and React directories:

```text
api-gateway/
└── src/main/java/com/enterprise/gateway/
    ├── ApiGatewayApplication.java
    ├── config/
    │   ├── CacheConfig.java             # Caffeine & Redis Setup
    │   ├── SecurityConfig.java          # JWT validation & RBAC
    │   └── WebClientConfig.java         # Reactive WebClient mTLS
    ├── controller/
    │   ├── AuthController.java          # Login and JWT generation
    │   └── LogSearchController.java     # Gateway unified search endpoint
    ├── model/
    │   ├── AuditRecord.java
    │   ├── LogRecord.java               # Aggregated response structure
    │   └── SearchRequest.java
    └── service/
        ├── AuditService.java            # Immutable file writer
        └── LogSearchCoordinator.java    # Reactive WebFlux orchestrator
```

```text
log-agent/
└── src/main/java/com/enterprise/logagent/
    ├── LogAgentApplication.java
    ├── config/
    │   ├── AgentSecurityConfig.java     # mTLS filter
    │   └── IndexerConfig.java           # MapDB instance setup
    ├── controller/
    │   └── AgentSearchController.java   # Local search API
    ├── indexer/
    │   ├── MapDbIndexManager.java       # DB writes and B-Tree lookups
    │   └── LogFileWatcher.java          # Monitors log folder / rotation
    └── service/
        ├── LogParserService.java        # Structured JSON log parser
        └── LogFileReaderService.java    # Precise byte seeker & gz unzipper
```

---

## 14. Sequence Diagrams

### Log Indexing Sequence (Background Process on Agent)

```mermaid
sequenceDiagram
    autonumber
    participant Watcher as LogFileWatcher
    participant Parser as LogParserService
    participant MapDB as MapDbIndexManager
    participant Disk as Local Indexes DB

    Watcher->>Watcher: Detect log change in app.log
    Watcher->>Parser: Read new line with byte offset & length
    Parser->>Parser: Parse JSON string to Map
    alt Valid log containing Correlation ID
        Parser->>MapDB: insert("correlationId:ABC123", FilePointer)
        MapDB->>Disk: Commit write to disk (transactional batch)
    end
```

---

## 15. Risks and Mitigation Plan

| Risk | Impact | Mitigation Strategy |
| :--- | :--- | :--- |
| **Disk Space Exhaustion by Index** | High | Index MapDB file is configured with compression. Automatic hourly pruning jobs run to clean references to deleted files. |
| **Log Format Inconsistency** | Medium | Parser handles non-JSON or malformed lines by skipping indexing and logging a parsing error to a separate `agent-errors.log`. |
| **Agent Server Downtime** | Medium | Gateway uses a 3s timeout and circuit breaker. The UI displays warning messages indicating which servers failed to respond. |
| **MapDB File Corruption** | Low | Since MapDB is a secondary index, it can be deleted safely. On startup, the Agent checks database integrity. If corrupted, it deletes the file and rebuilds the index from historical logs. |
| **Broad Wildcard Search Abuse** | High | API Gateway enforces maximum search time frames (max 7 days) and does not support empty or wildcard business identifier searches. |

---

## 16. Recommended Folder Structure

The complete folder layout within the workspace root:

```text
c:/Users/balac/OneDrive/Desktop/Project_Y/
├── .gitignore
├── README.md
├── docker-compose.yml
├── api-gateway/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
├── log-agent/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/
└── web-ui/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── App.css
        ├── App.jsx
        ├── main.jsx
        ├── components/
        │   ├── SearchPanel.jsx
        │   ├── LogGrid.jsx
        │   ├── TimelineView.jsx
        │   └── HealthDashboard.jsx
        └── services/
            └── api.js
```

---

## 17. CI/CD Strategy

We recommend a GitHub Actions pipeline designed to build, test, and package our microservices.

```mermaid
graph LR
    Commit[Git Commit] --> Build[Compile & Test]
    Build --> Scan[SonarQube & Trivy Scan]
    Scan --> Package[Build Docker Images]
    Package --> Push[Push to Container Registry]
    Push --> Deploy[Deploy via Ansible/K8s]
```

### Pipeline Key Steps:
1. **Compilation**: Runs `mvn clean test` for Java modules and `npm run test` for React.
2. **Quality Gate**: Runs SonarQube quality analysis and Trivy vulnerability scanner on dependencies.
3. **Image Packaging**: Compiles files into lightweight Docker images (`eclipse-temurin:17-jre-alpine` for backend).
4. **Deploy**: Triggers Ansible playbooks to deploy the Log Agent daemonset to application servers and rolling updates for the Gateway in Kubernetes.

---

## 18. Future Enhancement Roadmap

1. **AI Anomaly Detection**: Log Agents can report log frequency statistics to a lightweight model in the Gateway to flag structural anomalies.
2. **LLM Root Cause Summary**: Gateway integrates with an LLM (e.g. Gemini) to analyze aggregated logs of a failed Correlation ID and generate a natural language summary of the incident.
3. **Service Dependency Tree**: Automatically draw service interaction maps (e.g. Claims -> Payment -> Bank) based on the log journey timestamps.
4. **Active Alert Triggers**: Allow users to save searches as active alerts, where agents trigger Webhooks when matching logs are indexed.
5. **Trace propagation integration**: Support OpenTelemetry trace spans extraction alongside logs for advanced APM.
