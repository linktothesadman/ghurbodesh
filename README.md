# GhurboDesh

Main repository for the GhurboDesh project.

## Structure

| Folder | Contents |
|---|---|
| `api/` | Express.js + MongoDB backend. See [`api/README.md`](api/README.md) for setup and endpoints. |
| `web/` | React + Vite + Tailwind CSS frontend. See [`web/README.md`](web/README.md). |

## Quick start
```bash
# terminal 1: API
cd api && npm install && cp .env.example .env && npm run seed && npm start
# terminal 2: website
cd web && npm install && cp .env.example .env && npm run dev
```
Open http://localhost:5173.

More parts of the project will be added here as they are ready.
