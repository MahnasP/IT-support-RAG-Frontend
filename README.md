# IT Support RAG Assistant — Frontend

React 19, TypeScript, and Vite 8 single-page application for the Enterprise IT Support Agentic RAG Assistant. Built with Tailwind CSS v4, shadcn/Base UI primitives, Axios, and Streamdown + Shiki for syntax-highlighted troubleshooting responses, grounded citations, expandable execution traces, and an API-key-protected Admin workspace.

---

## Key Features

- **Conversational IT Support Workspace**: Multi-session sidebar (`AppSidebar`) persisted in browser `localStorage` (`it_rag_chat_sessions_v1`, `it_rag_active_session_id_v1`) with create, rename, switch, and delete actions plus 6 categorized starter prompts (`STARTER_PROMPTS`).
- **Grounded Answer Transparency**: Displays answer-source badges (`Internal Knowledge Base`, `External Web Search`, `General Conversation`, `Low-evidence Fallback`, `Policy / Guardrail Refusal`), confidence badges, deduplicated KB/web source cards (`MessageSources`), and collapsible node-by-node LangGraph execution traces (`ExecutionTrace`).
- **Safety & Escalation Callouts**: Surfaces automatic PII/secret redaction alerts (`PiiRedactionNotice`), external web disclaimers, and one-click `Copy Ticket Summary` (plus optional Service Desk link via `VITE_SERVICE_DESK_URL`) on low-evidence fallbacks.
- **Backend Health & Rate-Limit Resilience**: Probes `/api/v1/health` and `/api/v1/ready` on load (`HealthStatusBadge` showing `Checking`, `Backend Ready`, `Degraded (503)`, or `Backend Offline` with manual Retry) and enforces live `429 Retry-After` countdown cooldowns (`useRateLimitCooldown`).
- **Key-Gated Admin Workspace (`AdminSheet`)**:
  - Unlocks with `X-API-Key` stored only in `sessionStorage` (`it_rag_admin_api_key`), automatically locking and re-prompting on HTTP `401`.
  - **Knowledge Base Ingestion (`IngestView`)**: File upload with client-side extension/size checks, `document_type` selector (`auto`, `faq`, `policy`, `program`, `operational`, `technical`, `general`), upload progress bar, and per-session upload history.
  - **Audit Log Inspector (`AuditLogView`, `AuditDetailPanel`)**: Paginated workflow audit table filterable by `session_id`, also directly reachable from audit badge links inside chat answers.
- **Light / Dark Theme**: System-aware theme switcher (`ThemeProvider`, `ThemeToggle`) via `next-themes`.

---

## Architecture

### Component & Data Flow Architecture

```mermaid
flowchart TD
    Main["main.tsx and AppShell (App.tsx)"]

    subgraph UI["UI Layer (src/components)"]
        Sidebar["AppSidebar (Sessions CRUD)"]
        Header["HeaderBar + HealthStatusBadge + ThemeToggle"]
        Chat["ChatWorkspace, ChatMessageItem, and ChatComposer"]
        Meta["AnswerMeta + MessageSources + ExecutionTrace"]
        Admin["AdminSheet, AdminUnlockDialog, IngestView, and AuditLogView"]
    end

    subgraph Hooks["State & Hooks (src/hooks)"]
        UseHealth["useHealthCheck"]
        UseChat["useChatSession"]
        UseAdmin["useAdminAuth"]
        UseCooldown["useRateLimitCooldown"]
        UseStatus["useAgentStatusAdapter"]
    end

    subgraph API["Transport & Validation (src/api, src/lib)"]
        Client["client.ts (Axios + ApiError + Retry-After)"]
        Modules["healthApi | chatApi | ingestApi | auditApi"]
        Validation["validation.ts (Query, File & Trace Parsers)"]
    end

    subgraph Storage["Browser Storage"]
        Local[("localStorage (Chat Sessions)")]
        Session[("sessionStorage (Admin X-API-Key)")]
    end

    Backend["FastAPI Backend (VITE_API_BASE_URL/api/v1)"]

    Main --> UI
    UI --> Hooks
    UseChat --> UseCooldown
    UseChat --> UseStatus
    UseChat <--> Local
    UseAdmin <--> Session
    Hooks --> Validation
    Hooks --> Modules --> Client -->|"HTTPS JSON / FormData"| Backend
```

### Request & Rate-Limit Lifecycle

```mermaid
sequenceDiagram
    participant User
    participant Composer as "ChatComposer / useChatSession"
    participant Client as "client.ts (Axios)"
    participant Backend as "FastAPI (/api/v1)"

    User->>Composer: Submit IT query
    Composer->>Composer: validateChatQuery() (1..4000 chars, non-spam)
    Composer->>Composer: Append user + pending assistant messages
    Note over Composer: useAgentStatusAdapter cycles working steps
    Composer->>Client: POST /api/v1/chat { query, session_id }
    Client->>Backend: HTTP POST

    alt 200 OK
        Backend-->>Client: ChatResponse (answer, sources, trace, audit_id)
        Client-->>Composer: Update message & save to localStorage
    else 429 Too Many Requests
        Backend-->>Client: 429 + Retry-After header (CORS exposed)
        Client-->>Composer: ApiError (code='RATE_LIMITED', retryAfterSeconds)
        Composer->>Composer: triggerCooldown(retryAfterSeconds) & disable input
    end
```

---

## Tech Stack

- **Core**: React `19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.0`
- **Styling & UI**: Tailwind CSS v4 (`@tailwindcss/vite`), `@shadcn/react`, `radix-ui`, `lucide-react`, `sonner`, `next-themes`, `@fontsource-variable/geist`
- **Markdown & Code Highlighting**: `streamdown`, `@streamdown/code`, `shiki`
- **HTTP Client**: `axios` (plus Fetch `ReadableStream` SSE parser in `src/api/chatApi.ts` ready for v1.1 streaming)
- **Tooling & Testing**: `oxlint`, `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`

---

## Project Structure

```text
IT-support-RAG-Frontend/
├── index.html                          # HTML shell & page title
├── package.json                        # Scripts & dependencies
├── vite.config.ts                      # Vite + Tailwind v4 + @ alias configuration
├── vitest.config.ts                    # Vitest + jsdom test configuration
├── .env.example                        # Frontend environment variable template
└── src/
    ├── main.tsx                        # React root mount
    ├── App.tsx                         # AppShell layout orchestrating chat, health & admin
    ├── index.css                       # Tailwind v4 & design tokens
    ├── config/
    │   ├── env.ts                      # Normalized Vite env config & feature flags
    │   └── starterPrompts.ts           # 6 categorized IT support starter prompts
    ├── types/
    │   ├── api.ts                      # Backend DTOs, SSE contracts, ApiError class
    │   └── chat.ts                     # UI message, session, trace & upload state models
    ├── lib/
    │   ├── utils.ts                    # Classname merge helper
    │   ├── highlighter.tsx             # Shiki code syntax highlighter wrapper
    │   └── validation.ts               # Query/file validation, PII & trace step parsers
    ├── hooks/
    │   ├── useHealthCheck.ts           # Startup /health + /ready probe (8 s timeout)
    │   ├── useChatSession.ts           # Chat state, localStorage persistence, retry logic
    │   ├── useAdminAuth.ts             # sessionStorage X-API-Key unlock/lock state
    │   ├── useRateLimitCooldown.ts     # Live countdown timer from 429 Retry-After
    │   ├── useAgentStatusAdapter.ts    # Working step indicator for pending/streaming turns
    │   ├── use-highlighted-code.ts     # Async Shiki highlight hook
    │   └── use-mobile.ts               # Responsive breakpoint hook
    ├── api/
    │   ├── client.ts                   # Axios instance, error normalization, upload progress
    │   ├── healthApi.ts                # GET /api/v1/health & /api/v1/ready
    │   ├── chatApi.ts                  # POST /api/v1/chat (+ v1.1 SSE/memory/feedback stubs)
    │   ├── ingestApi.ts                # POST /api/v1/ingest multipart upload with progress
    │   └── auditApi.ts                 # GET /api/v1/audit & /api/v1/audit/{id}
    └── components/
        ├── layout/                     # AppSidebar, HeaderBar, HealthStatusBadge, Theme*
        ├── chat/                       # ChatWorkspace, ChatComposer, ChatMessageItem, AnswerMeta, MessageSources, ExecutionTrace, MessageFeedback
        ├── admin/                      # AdminSheet, AdminUnlockDialog, IngestView, AuditLogView, AuditDetailPanel
        └── ui/                         # shadcn / Base UI primitives
```

---

## Environment Variables

All variables use Vite's `VITE_*` prefix and are embedded at **build time** via `src/config/env.ts`.

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Base URL of the FastAPI backend (trailing slashes stripped automatically). |
| `VITE_ENABLE_STREAMING` | `false` | Enables v1.1 SSE streaming (`POST /api/v1/chat/stream`); keep `false` until backend SSE ships. |
| `VITE_ENABLE_FEEDBACK` | `false` | Shows message feedback controls (`POST /api/v1/feedback`); keep `false` for v1.0 backend. |
| `VITE_ENABLE_MEMORY` | `false` | Calls `DELETE /api/v1/chat/{session_id}` when deleting a chat; keep `false` for stateless backend. |
| `VITE_SERVICE_DESK_URL` | `""` | Optional external Service Desk ticket URL shown on fallback escalation callouts. |

---

## Client Validation & Backend Constraints

- **Chat Input (`src/lib/validation.ts`)**: Mirrors backend Layer-1 validation (`1..4000` characters, at least one Unicode letter/number, `<30` consecutive identical characters).
- **Document Upload (`IngestView.tsx`)**: Validates `.pdf`, `.docx`, `.md`, `.markdown`, `.txt`, non-empty files, and `<= 20 MB` client-side (note: if the backend is hosted on Vercel Hobby, uploads above **4.5 MB** are rejected by Vercel with HTTP `413`).
- **Health Probe (`useHealthCheck.ts`)**: `/api/v1/health` and `/api/v1/ready` each use an `8_000 ms` timeout; if the backend fails or cold-starts slowly, click **Retry** in the header badge.

---

## Local Development & Scripts

### Prerequisites

- **Node.js `20.19+` or `22.12+`** (required by Vite 8; Node 18 is unsupported).
- Running backend API instance (`IT-support-RAG-assistant`).

### Run Locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Ensure the backend's `CORS_ORIGINS` includes `http://localhost:5173`.

### Available Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite development server with HMR. |
| `npm run build` | Type-check (`tsc -b`) and build production static assets into `dist/`. |
| `npm run lint` | Run `oxlint` across the codebase. |
| `npm test` | Run Vitest unit & component tests once (`vitest run`). |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run preview` | Preview the production `dist/` bundle locally. |

### Testing

Tests run with Vitest and Testing Library against mocked API transports:

```bash
npm test
```

Current suite coverage: **32 tests** across **6 test files** (`src/lib/__tests__/validation.test.ts`, `src/api/__tests__/client.test.ts`, `src/hooks/__tests__/useChatSession.test.ts`, `src/components/chat/__tests__/ChatMessageItem.test.tsx`, `src/components/chat/__tests__/ChatComposer.test.tsx`, `src/components/admin/__tests__/AdminAuthAndIngest.test.tsx`).

---

## Deployment (Vercel Hobby or Cloudflare Pages)

Both Vercel Hobby (non-commercial/portfolio) and Cloudflare Pages host this static Vite SPA for free with no credit card:

1. Push `IT-support-RAG-Frontend` to GitHub.
2. Connect the repository with:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Node.js Version**: `22.x` (`NODE_VERSION=22`)
3. Set production environment variables:
   - `VITE_API_BASE_URL=https://<your-backend-domain>` (no trailing slash)
   - `VITE_ENABLE_STREAMING=false`
   - `VITE_ENABLE_FEEDBACK=false`
   - `VITE_ENABLE_MEMORY=false`
   - Optional: `VITE_SERVICE_DESK_URL=https://...`
4. Add your deployed frontend origin (e.g. `https://your-app.vercel.app` or `https://your-app.pages.dev`) to `CORS_ORIGINS` on the backend and redeploy the backend so requests and `Retry-After` headers work cross-origin.
