# Server Requirements: FastAPI Backend Updates for Next.js UI

This document outlines the required changes to the FastAPI server (`pentest_agent/web/server.py`) to fully support the modern Next.js interface for `AISec360 Agent`.

---

## 1. Enable CORS for Frontend Development
Since the Next.js dev server runs on `http://localhost:3000` (and production may run on a separate port/host) and the FastAPI backend runs on `http://localhost:8080`, CORS headers are required.

### Required Action
Add `CORSMiddleware` to the FastAPI app instance:

```python
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Pentest Agent UI", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 2. Standardize SSE Done Event
To notify the frontend that streaming is complete and to update the UI status from `running`/`paused` to `done`, the SSE stream must emit a terminal done event.

### Required Action
When the agent finishes running, the generator of `GET /api/sessions/{id}/events` must yield a `done` event.
```python
yield "event: done\ndata: {}\n\n"
```
Or if JSON-wrapped event payload structure is used:
```json
{
  "event_type": "done",
  "data": {}
}
```

---

## 3. History Replay Update (`GET /api/sessions/{id}/history`)
For history replay, the backend returns the `events` list representing what happened during the session. The frontend needs to know when to close text streaming bubbles.

### Required Action
Ensure that the `events` list in the response from `GET /api/sessions/{id}/history` includes `event_type: "text_end"` events mirroring the live SSE stream.
Each `text_end` event should carry the agent identifier in the data payload:
```json
{
  "event_type": "text_end",
  "data": {
    "agent": "recon" // or "scanner", "exploit", etc.
  }
}
```

---

## 4. Discrete Token Usage SSE Event
The frontend's "AI Compute" panel tracks live token usage. Tokens should update incrementally rather than only at the end.

### Required Action
After each LLM call (or inside the event loop), emit a `tokens` event over SSE:
```json
{
  "event_type": "tokens",
  "data": {
    "input_tokens": 1240,
    "output_tokens": 580,
    "cache_read_input_tokens": 300,
    "cache_creation_input_tokens": 200
  }
}
```

---

## 5. HITL Screenshot URL & Serving
In the existing implementation, the HITL screenshot path returned in the `hitl` SSE event is a filesystem path. The frontend cannot access local files directly due to browser security boundaries.

### Required Action
1. The `screenshot` attribute in the `hitl` SSE event data payload must return a web-accessible URL instead of a local file path:
   ```json
   {
     "event_type": "hitl",
     "data": {
       "screenshot": "/api/sessions/{session_id}/screenshot",
       "message": "Click on the element to proceed"
     }
   }
   ```
2. Implement a new FastAPI endpoint `GET /api/sessions/{id}/screenshot` that serves the latest screenshot file.
   ```python
   @app.get("/api/sessions/{id}/screenshot")
   async def get_session_screenshot(id: str):
       # Retrieve screenshot path from active session state or workspace folder
       # example: /workspace/exploit/screenshots/screenshot_latest.png
       screenshot_path = resolve_latest_screenshot(id) 
       if not screenshot_path.exists():
           raise HTTPException(status_code=404, detail="Screenshot not found")
       return FileResponse(str(screenshot_path), media_type="image/png")
   ```

---

## 6. Dedicated Findings Endpoint (`GET /api/sessions/{id}/findings`)
Currently, findings are inferred from workspace files on the client side. A dedicated endpoint is needed to return structured finding records.

### Required Action
Implement `GET /api/sessions/{id}/findings` returning the collection of findings in a structured format:
```json
[
  {
    "id": "finding-unique-id",
    "title": "SQL Injection on /api/login",
    "severity": "Critical", // Critical | High | Medium | Low | Info
    "url": "http://target-app/api/login",
    "description": "A SQL injection vulnerability was found in the username field."
  }
]
```

---

## 7. Active Agents Endpoint (`GET /api/sessions/{id}/agents`)
The UI displays the active agents working on the scan under the "Activity / Agents" tab.

### Required Action
Implement `GET /api/sessions/{id}/agents` returning details of all agents invoked during the session:
```json
[
  {
    "name": "Web Content Discovery Agent",
    "tool_count": 12,
    "description": "Performs reconnaissance and directory enumeration."
  }
]
```

---

## 8. Report Download Zip Endpoint (`POST /api/sessions/{id}/report/download`)
Allow users to download a compiled zip or tar archive of all workspace artifacts, scans, screenshots, and logs.

### Required Action
Implement `POST /api/sessions/{id}/report/download` or `GET /api/sessions/{id}/report/download` that packages `/workspace/` subdirectories into an archive and serves it:
```python
@app.get("/api/sessions/{id}/report/download")
async def download_report(id: str):
    # Zip the workspace directory for the session
    zip_path = create_workspace_zip(id)
    return FileResponse(zip_path, filename=f"report_{id}.zip", media_type="application/zip")
   ```

---

## 9. Delete Session & Workspace Cleanup (`DELETE /api/sessions/{id}`)
Ensure that deleting a scan session cleans up the DB entries AND deletes the corresponding folder in the host workspace.

### Required Action
Extend the existing `DELETE` handler to execute directory cleanup:
```python
@app.delete("/api/sessions/{id}")
async def delete_session(id: str):
    # 1. Clean up from database (using _delete_session_from_db)
    await _delete_session_from_db(id)
    # 2. Delete filesystem workspace folder safely
    session_workspace = Path(WORKSPACE_DIR) / id
    if session_workspace.exists():
        shutil.rmtree(session_workspace)
    return {"ok": True}
```

---

## 10. (Optional) Natively Serving Frontend Static Files
In production, it is beneficial for FastAPI to serve the Next.js static build directly, removing the need for a separate Node runtime.

### Required Action
After building the Next.js app with static exports (`output: "export"` in `next.config.mjs`), place the `out/` build artifacts into the backend's `static` folder and mount it:
```python
# Serve Next.js exported static assets
app.mount("/", StaticFiles(directory="aisec360-ui/out", html=True), name="frontend")
```
*(Note: If Next.js runs on a node server in production, running Next.js on port 3000 alongside FastAPI on port 8080 remains the standard mode).*
