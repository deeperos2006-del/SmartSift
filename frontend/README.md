# SmartSift frontend

This Next.js App Router client provides the complaint analysis, batch processing, human review, and strategic insights views. Run the backend and frontend instructions in the repository-root [README](../README.md).

```bash
npm ci
npm run dev
```

The browser sends API requests to same-origin `/api/*` routes. `app/api/[...path]/route.ts` proxies them to the backend origin configured by `SMARTSIFT_BACKEND_ORIGIN` (default: `http://127.0.0.1:8000`). If `SMARTSIFT_API_TOKEN` is set in the Next.js server environment, the proxy adds it as a bearer token without exposing it to browser code.
