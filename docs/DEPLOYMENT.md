# Deployment guide

## Recommended production layout

Deploy the frontend and backend as separate services:

| Project part | Suggested service | Deploy settings |
|---|---|---|
| React/Vite frontend | Vercel static site | Root directory `frontend`; install `npm ci`; build `npm run build`; output `dist` |
| Express + Socket.IO backend | Render Web Service (or another always-on Node.js host with WebSocket support) | Root directory `backend`; build `npm ci`; start `npm start`; health check `/api/health/ready` |
| MongoDB | MongoDB Atlas | Create a production database and set `MONGO_URI` on the backend |
| Resume/avatar files | Cloudinary | Set the three `CLOUDINARY_*` variables on the backend |
| AI | Groq; OpenAI only if using embeddings | Set `GROQ_API_KEY`; `OPENAI_API_KEY` is optional and enables the embedding/RAG path |
| Cache | Redis-compatible managed service (optional) | Set `REDIS_URL` and `REDIS_ENABLED=true`; otherwise explicitly set `REDIS_ENABLED=false` |

Do not deploy the Express/Socket.IO server as a serverless function: live interview sockets need a long-running backend process. Check that the selected backend plan supports WebSocket connections and has enough memory for the app. Vercel hosts the frontend only in this layout.

## Deploy the backend

1. Create a Node.js web service from this repository and set its root directory to `backend`.
2. Set the build command to `npm ci` and the start command to `npm start`. The backend does not need a separate compile step.
3. Configure these environment variables in the hosting dashboard (do not commit them):

   | Variable | Required | Notes |
   |---|---:|---|
   | `NODE_ENV` | Yes | Set to `production` |
   | `MONGO_URI` | Yes | Atlas connection string; allow network access only from the backend host where possible |
   | `JWT_SECRET` | Yes | Generate a unique, random secret (at least 32 characters) |
   | `JWT_REFRESH_SECRET` | Yes | Generate a different unique, random secret |
   | `GROQ_API_KEY` | Yes | Required for AI interview and coaching features |
   | `CLOUDINARY_CLOUD_NAME` | For uploads | Cloudinary account value |
   | `CLOUDINARY_API_KEY` | For uploads | Cloudinary account value |
   | `CLOUDINARY_API_SECRET` | For uploads | Keep private; backend only |
   | `CLIENT_URL` | Yes | Exact deployed frontend origin, for example `https://your-app.vercel.app` (no path or trailing slash) |
   | `TRUST_PROXY_HOPS` | No | Number of trusted reverse proxies before the app; use `1` for the recommended Render deployment. Production defaults to `1`; local development defaults to `0`. |
   | `PORT` | Usually no | Let the host provide it |
   | `OPENAI_API_KEY` | No | Needed for embedding/RAG functionality; the app can run without it |
   | `REDIS_ENABLED` | Yes | Set `false` when no Redis service is configured |
   | `REDIS_URL` | If Redis enabled | Managed Redis connection URL |
   | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth only | Google OAuth client credentials |
   | `GOOGLE_REDIRECT_URI` | OAuth only | `https://<backend-host>/api/auth/google/callback` |

4. Configure the database provider's network access for the backend host. Avoid publicly allowing all IP addresses unless the provider requires it and you understand the exposure.
5. After deploy, confirm `https://<backend-host>/api/health/ready` returns HTTP 200. This endpoint requires MongoDB to be connected; it also requires Redis only when `REDIS_REQUIRED=true`.

The backend uses both HTTP APIs and Socket.IO. Keep WebSocket support enabled at the backend host and ensure the frontend origin is permitted by `CLIENT_URL`.

## Deploy the frontend

1. Create a Vercel project from this repository with root directory `frontend`.
2. Use `npm ci` for install, `npm run build` for build, and `dist` as the output directory. `frontend/vercel.json` provides the SPA route fallback.
3. Set these Vercel project environment variables for the Production environment:

   - `VITE_API_URL=https://<backend-host>/api` — include `/api`; use the deployed backend URL, not `localhost`.
   - `VITE_APP_NAME=AI Interview Prep` (optional)

   `VITE_API_URL` is embedded during the frontend build, so redeploy after changing it. Never put API keys, JWT secrets, OAuth client secrets, or database credentials in `VITE_*` variables; browser code can expose them.
4. Redeploy after setting variables, then visit the frontend URL and test login, API calls, and a live interview connection.

## OAuth setup

For Google sign-in, add the deployed frontend origin to the Google OAuth authorized JavaScript origins and the backend callback URL to authorized redirect URIs:

```text
https://<backend-host>/api/auth/google/callback
```

Set the same callback URL in the backend's `GOOGLE_REDIRECT_URI`, and set `CLIENT_URL` to the frontend origin. For local development use the local callback and origin values from `backend/.env.example`.

## Create the first administrator

Set `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` as temporary backend environment variables, then run `node src/scripts/seedAdmin.js` from the backend service shell or locally with production database access. Use a unique strong password, remove the temporary variables after seeding, and do not commit them.

## Smoke checks and common deployment failures

- `GET /api/health/live` should return HTTP 200 even during dependency startup.
- `GET /api/health/ready` should return HTTP 200 once MongoDB is connected.
- A browser CORS error usually means backend `CLIENT_URL` does not exactly match the frontend origin.
- API requests pointing at localhost mean `VITE_API_URL` was missing or incorrect at build time; fix it and rebuild the frontend.
- Google OAuth errors usually mean the callback URI or authorized frontend origin does not exactly match the configured deployed URLs.
- Live interview connection failures usually mean the backend host/proxy does not support WebSockets, or the browser is using a stale frontend build/backend URL.
- Upload errors require valid Cloudinary credentials. Resume upload functionality is unavailable until Cloudinary is configured.

For local development, copy `backend/.env.example` and `frontend/.env.example` to their corresponding `.env` files and use the root `npm run dev` command.
