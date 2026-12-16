# SmartSift

SmartSift is a web application for triaging customer feedback, analyzing product complaints, and coordinating human review. It combines a FastAPI service with a Next.js dashboard and persists lightweight prototype data as local CSV and JSON files.

> **License:** No license file is present in this checkout. Confirm redistribution rights and add the applicable license before publishing or redistributing this repository.

## Capabilities

- Analyze one complaint and route routine requests separately from technical or ambiguous reports.
- Upload a CSV for batch processing. The current interactive flow processes at most 30 rows per upload.
- Store analysis history and a deduplicated review queue in the configured data directory.
- Validate queued records from the annotator workspace.
- Review dashboard counters and request an LLM-generated issue summary and action plan.
- Inspect local service and configuration status through `/health` or the command-line checker.

## Architecture

```text
Browser -> Next.js dashboard -> /api/* server proxy -> FastAPI
                                      |-> semantic triage (Sentence Transformers)
                                      |-> detailed analysis and reports (Groq, optional)
                                      `-> local CSV/JSON persistence
```

Backend modules are grouped by responsibility:

- `app/main.py` defines HTTP endpoints and connects feature services.
- `app/models/schemas.py` contains validated API data models.
- `app/services/triage.py` classifies routine and complex feedback using a MiniLM embedding model and keyword rules.
- `app/services/llm.py` calls Groq for detailed complaint analysis and aggregate reports.
- `app/services/storage.py` manages local history, batch state, and review-queue files.
- `app/healthcheck.py` reports configuration and local dependency readiness.

The frontend is a Next.js App Router application. `frontend/components/dashboard/` separates the complaint, batch, review, and insights workspaces from the navigation shell, with shared domain types and session-storage helpers. Browser requests use same-origin `/api` paths; `frontend/app/api/[...path]/route.ts` proxies them to the backend, avoiding a browser-side hard-coded service host and keeping the optional API token server-side.

## Requirements

- Python 3.10 or newer
- Node.js 20.9 or newer and npm
- A Groq API key for detailed LLM analysis and generated reports (the local semantic router remains available without it)

## Configuration

Copy the example file and set a valid key if LLM features are needed:

```bash
cp .env.example .env
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `GROQ_API_KEY` | Groq credential for detailed complaint analysis and reports | unset |
| `GROQ_MODEL` | Groq chat model identifier | `llama-3.3-70b-versatile` |
| `SMARTSIFT_DATA_DIR` | Directory for generated history and batch state | `./data` |
| `SMARTSIFT_ALLOWED_ORIGINS` | Comma-separated browser origins accepted by FastAPI | `http://localhost:3000` |
| `SMARTSIFT_ENVIRONMENT` | Set to `production` to require API authentication | `development` |
| `SMARTSIFT_API_TOKEN` | Shared bearer token for protected API routes; set in both backend and Next.js server environments | unset in local development |
| `SMARTSIFT_BACKEND_ORIGIN` | Backend destination used by the Next.js `/api/*` server proxy | `http://127.0.0.1:8000` |

`GROQ_API_KEY` and `SMARTSIFT_API_TOKEN` are server-side secrets. Do not put them in `NEXT_PUBLIC_*` variables or commit a populated `.env` file. Local development defaults to no API token; in production, set `SMARTSIFT_ENVIRONMENT=production` and configure the same strong, randomly generated `SMARTSIFT_API_TOKEN` for FastAPI and the Next.js server. The Next.js proxy adds the bearer header without exposing the token to browser code. `/health` and API documentation remain public; other API routes return 401 without a valid token (or 503 if production auth is required but unconfigured).

## Data handling and privacy

Complaint text is written to local CSV files under `SMARTSIFT_DATA_DIR` and the complaint workspace keeps its current input, result, and history in browser `sessionStorage`. When `GROQ_API_KEY` is configured, complex complaint text and up to 30 recent complaint texts are sent to Groq for analysis/report generation. Do not submit personally identifiable or otherwise sensitive customer data unless your privacy notice, consent, retention policy, and Groq terms permit that processing.

## Run locally

### Backend

From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\\Scripts\\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The first complaint routed through the semantic classifier may download the `all-MiniLM-L6-v2` model. The API documentation is available at `http://localhost:8000/docs`.

### Frontend

In another terminal, from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. The Next.js server-side `/api/*` route forwards requests to `SMARTSIFT_BACKEND_ORIGIN`. Set that variable in the environment before starting Next.js if the backend uses a different address. In production, also set `SMARTSIFT_ENVIRONMENT=production` and the same `SMARTSIFT_API_TOKEN` in both the backend and Next.js server environments; never expose it as a `NEXT_PUBLIC_*` variable.

## Health and configuration checks

The HTTP health endpoint reports whether local dependencies are available, whether the embedding model has been loaded in this process, whether the data directory is usable, whether Groq is configured, and whether production API authentication is configured:

```bash
curl http://localhost:8000/health
```

Run the same checks from the command line:

```bash
python -m app.healthcheck
```

Pass `--warm-model` to initialize the semantic model (this can download model files), or `--require-groq` to fail when no Groq key is configured. The health check does not make an external Groq API request, so it confirms local configuration rather than remote credential validity.

## Verification commands

```bash
python -m compileall -q app
python -m app.healthcheck
cd frontend && npm run lint && npm run build
```

Generated records are stored under `SMARTSIFT_DATA_DIR`; the included `data/demo_dataset.csv` is sample input and is not modified by normal operation.
