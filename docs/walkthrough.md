# Walkthrough - Enterprise Distributed Log Retrieval Platform

We have successfully scaffolded and written the complete codebase for the **Enterprise Distributed Log Retrieval Platform**. This walkthrough summarizes the implementation, details how the components interact, and guides you on running and testing the system.

---

## 🛠️ Codebase Overview

We created the following components inside the workspace `c:/Users/balac/OneDrive/Desktop/Project_Y`:

1. **System Design Specification** (`docs/system_design_specification.md`): Fulfills all 18 deliverables, containing Mermaid architecture and sequence diagrams, API designs, indexing schemas, security matrices, and risks plans.
2. **Log Agent** (`log-agent/`): 
   - A Spring Boot daemon that monitors local logs.
   - Built-in incremental indexing using **MapDB** mapping business IDs to byte pointers.
   - Seek-based direct file reader that reads precise bytes from active files and decompresses `.gz` streams on-the-fly.
   - Secured search REST endpoint (`/api/v1/agent/search`) checking header secrets.
3. **API Gateway** (`api-gateway/`):
   - A centralized Spring Boot WebFlux gateway.
   - Coordinates parallel scatter-gather search queries to Log Agents using WebFlux's reactive `WebClient`.
   - Validates user JWT security bearer tokens and applies RBAC security.
   - Caches search outcomes inside Caffeine Cache for 15 minutes.
   - Appends immutable search audit lines in local files.
4. **React Web UI** (`web-ui/`):
   - Modern React + Vite application styled with custom Material UI dark themes and glassmorphism styling.
   - Integrates **AG Grid** with sorting, paging, filtering, and custom level badge colors.
   - Provides an interactive **Transaction Journey Timeline** showing event flows.
   - Includes a **Connection Health Dashboard** checking agent status.
   - Embeds CSV, JSON, and TXT data exporters.
5. **Docker Compose Setup** (`docker-compose.yml`):
   - Deploys the Gateway on port `8080`, agent 01 on port `8081`, and agent 02 on port `8082`.
   - Sets up logs sharing via volumes `./logs/app01` and `./logs/app02`.

---

## 🔑 Pre-Configured Users and Roles

The gateway enforces Role-Based Access Control (RBAC):

- **admin** / `admin123` -> Role: `ROLE_ADMIN` (Full log search, health dashboard, and security audits view)
- **operations** / `ops123` -> Role: `ROLE_OPERATIONS` (Log search and health dashboard access)
- **support** / `support123` -> Role: `ROLE_SUPPORT` (Log search only)
- **owner** / `owner123` -> Role: `ROLE_OWNER` (Log search only)

---

## 🚀 Step-by-Step Execution Guide

### Step 1: Deploy with Docker Compose
In your terminal, navigate to the workspace root and run:
```bash
docker compose up --build -d
```
This builds and starts the Gateway and both Log Agents.

### Step 2: Seed Mock Log Files
To simulate application logs, create the directories and seed some standardized JSON logs:

Create file `./logs/app01/app.log` containing:
```json
{"timestamp": "2026-06-10T10:10:20.000Z", "correlationId": "ABC123", "transactionId": "TXN001", "service": "ClaimsService", "server": "APP01", "instance": "Claims-1", "logLevel": "INFO", "message": "Claim Request Received"}
{"timestamp": "2026-06-10T10:10:25.000Z", "correlationId": "ABC123", "transactionId": "TXN001", "service": "ClaimsService", "server": "APP01", "instance": "Claims-1", "logLevel": "INFO", "message": "Claim Validation Succeeded"}
```

Create file `./logs/app02/app.log` containing:
```json
{"timestamp": "2026-06-10T10:10:30.000Z", "correlationId": "ABC123", "transactionId": "TXN001", "service": "PaymentService", "server": "APP02", "instance": "Payment-1", "logLevel": "INFO", "message": "Payment processing completed"}
```

### Step 3: Run the Frontend React Web UI
Navigate to the `web-ui` folder, install dependencies, and start the development server:
```bash
cd web-ui
npm install
npm run dev
```
Open your browser at `http://localhost:3000`.

### Step 4: Validate Searches and Dashboard
1. Log in using `admin` / `admin123`.
2. Under **Search Logs**, enter `ABC123` for Correlation ID and click **Search**.
3. View the logs aggregated in the **AG Grid** table and click on any row to open the raw JSON inspector.
4. Scroll down to review the chronological **Transaction Journey Timeline**.
5. Switch to **Agent Health** to check the UP status of both `APP01` and `APP02`.
6. Switch to **Security Audit Logs** to verify that your search action was recorded.
7. Try exporting logs as **CSV** or **JSON** using the export buttons.

---

## ☁️ Deploying the Frontend to Vercel

The **React Web UI** (`web-ui`) can be hosted directly on Vercel as a static Single Page Application (SPA). We have created a [web-ui/vercel.json](file:///c:/Users/balac/OneDrive/Desktop/Project_Y/web-ui/vercel.json) file to handle SPA client-side routing (rewriting URLs to `index.html` to avoid 404s) and proxy backend API calls.

### Steps to Deploy:
1. Initialize Git in the workspace and push the project to a remote repository (e.g., GitHub).
2. Log in to [Vercel](https://vercel.com).
3. Import the repository into your Vercel Dashboard.
4. Set the **Root Directory** parameter to `web-ui`.
5. Under **Build & Development Settings**, Vercel will automatically detect **Vite** as the framework.
6. Click **Deploy**.
7. Once deployed, edit the destination domain in [web-ui/vercel.json](file:///c:/Users/balac/OneDrive/Desktop/Project_Y/web-ui/vercel.json) (currently set to `https://your-production-gateway.com`) to match your hosted API Gateway URL.

