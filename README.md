# Examora

Online exam platform with AI proctoring: face enrollment with liveness, continuous identity verification, multiple-face / looking-away detection, browser and audio monitoring, and a live admin monitoring view.

## Architecture

```
browser ──HTTPS──▶ caddy (TLS) ──▶ web (nginx: React build, /api + /socket.io proxy)
                                        │
                                        ▼
                                   api (Express, stateless, scale with --scale api=N)
                                   │      │        │
                               mongo   redis    ml (FastAPI + InsightFace, internal only)
```

| Folder | What it is |
|---|---|
| `frontend/` | React + Vite + Tailwind. Captures webcam frames; does no ML itself. |
| `backend/` | Express API. Owns all data and proctoring policy (scores, thresholds, flagging). |
| `ml-service/` | Stateless FastAPI face service: detection, ArcFace embeddings, 1:1 matching, head pose. |
| `docker-compose.yml`, `Caddyfile` | Production stack with automatic HTTPS. |

### How proctoring works

1. **Enrollment** (once per student): 5 guided frames (straight, left, right, …). Each must contain exactly one face; all must be the same person; the head-turn sweep must span both sides (liveness: a printed photo can't do this). 5 ArcFace embeddings are stored. Re-enrollment needs an admin reset.
2. **Exam start**: 3 guided frames, matched 1:1 against the student's own embeddings plus the same liveness check. One attempt per exam.
3. **During the exam** (every 5 s): the frame is checked for face count, identity (cosine similarity ≥ `MATCH_THRESHOLD`, two consecutive misses before a violation), and head pose. Tab switches, fullscreen exits, focus loss and audio events are also reported.
4. Each violation is scored (low 2 / medium 5 / high 10), stored in its own collection, and pushed live to admins over Socket.io. At `FLAG_THRESHOLD` points the session is flagged for review (never auto-failed).

## Deploy (VPS with Docker)

Needs a server with ~4 GB RAM and a domain whose DNS points at it.

```bash
cp .env.example .env        # fill in DOMAIN, JWT_SECRET, ML_INTERNAL_TOKEN, ADMIN_EMAIL, ADMIN_PASSWORD
docker compose up -d --build
```

Open `https://<DOMAIN>` and log in with the admin account from `.env`. Caddy gets the TLS certificate automatically (HTTPS is required — browsers block the webcam on plain HTTP).

Scale the API: `docker compose up -d --scale api=3` (state lives in Mongo/Redis; the Socket.io Redis adapter fans events out). Scale face processing with `ML_WORKERS` (~600 MB RAM each).

Back up the `mongo_data` volume (`docker compose exec mongo mongodump --archive > backup.archive`).

## Local development

```bash
docker compose up -d mongo redis ml           # infra + face service
cd backend  && cp .env.example .env && npm install && npm run dev
cd frontend && npm install && npm run dev     # http://localhost:5173 (proxies /api to :5000)
```

For local dev, expose the services to the host by adding `ports` (`27017`, `6379`, `8000`) in a `docker-compose.override.yml`.

## Tests

```bash
docker compose run --rm -u root ml sh -c "pip install -q pytest httpx && python -m pytest -q"
```

## Tuning

| Variable | Default | Effect |
|---|---|---|
| `MATCH_THRESHOLD` | `0.35` | Face similarity cutoff. Raise if impostors pass, lower if real students get mismatches. |
| `FLAG_THRESHOLD` | `30` | Violation score that flags a session. |
| `ML_WORKERS` | `2` | Parallel face-processing processes. |

## Limitations

- **Model licence**: InsightFace's pretrained `buffalo_l` weights are licensed for **non-commercial research only**. Fine for a college project; for a commercial product, license them from InsightFace or swap in a commercially licensed model.
- Liveness is a head-turn challenge, not a dedicated anti-spoofing model: it stops printed photos and still screens, not a replayed video or a virtual camera.
- No phone/object detection, and no 1:N check that one person hasn't enrolled two accounts.
