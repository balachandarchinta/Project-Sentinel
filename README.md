# Enterprise Distributed Log Retrieval Platform

This repository contains the prototype implementation of the **Enterprise Distributed Log Retrieval Platform**, an enterprise-grade log search system designed for Support, Operations, and Engineering teams. It permits parallel searching and retrieval across multiple remote application servers using correlation IDs and other business identifiers, keeping logs strictly on their source servers without a central database.

## 📁 Project Structure

```text
Project_Y/
├── docs/
│   └── system_design_specification.md  # Fulfills all 18 deliverables
├── api-gateway/                         # Spring Boot Central WebFlux Gateway (Port 8080)
├── log-agent/                           # Spring Boot Distributed Agent Daemon (Port 8081)
├── web-ui/                              # React + Material UI + AG Grid Frontend (Port 3000)
├── logs/                                # Local mounted directories for simulated app logs
├── docker-compose.yml                   # Simulated multi-server docker orchestrator
└── README.md
```

## 🚀 How to Run the Platform

### Method 1: Using Docker Compose (Recommended)

1. Ensure Docker and Docker Compose are installed on your machine.
2. In the workspace root, run:
   ```bash
   docker compose up --build -d
   ```
3. This spins up:
   - **Central API Gateway** on port `8080`
   - **Log Agent 01** (representing server `APP01`) on port `8081`
   - **Log Agent 02** (representing server `APP02`) on port `8082`

4. Place test structured log files in:
   - `./logs/app01/app.log`
   - `./logs/app02/app.log`

### Method 2: Running Services Separately (Locally)

#### 1. Start Log Agent
```bash
cd log-agent
mvn clean spring-boot:run
```
*Runs on port 8081 by default. Indexes logs in `./logs/app.log`.*

#### 2. Start API Gateway
```bash
cd api-gateway
mvn clean spring-boot:run
```
*Runs on port 8080 by default. Directs traffic to Log Agent running on port 8081.*

#### 3. Start Web UI React App
```bash
cd web-ui
npm install
npm run dev
```
*Runs on port 3000. Proxies API calls automatically to `localhost:8080`.*

---

## 🔑 Default Authentication Credentials

The following users are pre-configured in the platform's security provider:

| Username | Password | Role | Access Level |
| :--- | :--- | :--- | :--- |
| **admin** | `admin123` | `ROLE_ADMIN` | Full Access + Security Audits |
| **operations** | `ops123` | `ROLE_OPERATIONS` | Search Logs + View Agent Health |
| **support** | `support123` | `ROLE_SUPPORT` | Search Logs Only |

---

## 🔍 Log Format Standardization

The Log Agents expect JSON formatted log lines in their monitored files. Example:

```json
{"timestamp": "2026-06-10T10:10:20Z", "correlationId": "ABC123", "transactionId": "TXN001", "service": "ClaimsService", "server": "APP01", "instance": "Claims-1", "logLevel": "INFO", "message": "Claim submitted successfully"}
{"timestamp": "2026-06-10T10:10:22Z", "correlationId": "ABC123", "transactionId": "TXN001", "service": "PaymentService", "server": "APP02", "instance": "Payment-1", "logLevel": "INFO", "message": "Payment processing completed"}
```
