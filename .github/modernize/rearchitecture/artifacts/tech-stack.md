# Existing Technology Stack

## Languages, runtimes and packaging

- **Backend language:** JavaScript, CommonJS (`require`/`module.exports`).
- **Frontend language:** JavaScript with JSX, ES modules; no TypeScript source/config was found in the application source.
- **Backend runtime:** Node.js. README states Node.js 18+; neither root nor app `package.json` sets an `engines` field. Current environment reports Node.js 26.13.1 and npm 11.20.0.
- **Repository shape:** root scripts plus separate `backend/` and `frontend/` npm packages; no workspace tool or shared TypeScript compilation step.
- **Package locks:** root, backend and frontend `package-lock.json` files are present.

## Backend

**Application/runtime:** Express 4, Node.js HTTP server, Socket.IO 4, MongoDB with Mongoose 8.

| Dependency | Declared version | Use evidenced in source |
|---|---:|---|
| `@langchain/community` | `^1.1.24` | LangChain ecosystem dependency. |
| `@langchain/core` | `^1.5.1` | LangChain ecosystem dependency. |
| `@langchain/openai` | `^1.3.0` | OpenAI embeddings in RAG service. |
| `@langchain/textsplitters` | `^1.0.1` | Text splitting dependency. |
| `axios` | `^1.18.1` | HTTP client. |
| `bcryptjs` | `^2.4.3` | Password hashing. |
| `cloudinary` | `^2.2.0` | Remote file storage integration. |
| `compression` | `^1.8.1` | HTTP response compression. |
| `cors` | `^2.8.6` | CORS middleware. |
| `dotenv` | `^16.4.5` | Environment configuration. |
| `express` | `^4.18.3` | HTTP API framework. |
| `express-async-errors` | `^3.1.1` | Async Express error forwarding. |
| `express-rate-limit` | `^7.2.0` | HTTP rate limiting. |
| `express-validator` | `^7.0.1` | Request validation middleware. |
| `groq-sdk` | `^0.3.3` | Groq chat-completion client. |
| `helmet` | `^7.1.0` | HTTP security headers. |
| `ioredis` | `^5.10.1` | Declared, but no backend source import/reference was found in the scan. |
| `jsonwebtoken` | `^9.0.2` | Candidate/admin JWT authentication. |
| `langchain` | `^1.2.36` | LangChain application package. |
| `mongoose` | `^8.2.3` | MongoDB ODM and schemas. |
| `morgan` | `^1.10.0` | HTTP request logging. |
| `multer` | `^1.4.5-lts.1` | Multipart upload parsing. |
| `multer-storage-cloudinary` | `^4.0.0` | Cloudinary upload adapter dependency. |
| `node-cron` | `^4.5.0` | Scheduled-task dependency. |
| `pdf-parse` | `2.4.5` | PDF text extraction. |
| `pg` | `^8.22.0` | Declared, but no backend source import/reference was found in the scan; PostgreSQL is not the documented primary datastore. |
| `redis` | `^6.1.0` | Official Redis client used by `config/redis.js`; Redis is environment-configurable. |
| `socket.io` | `^4.8.3` | Server-side realtime sessions and streaming. |
| `winston` | `^3.13.0` | Application logging. |

Backend development dependencies: `jest ^29.7.0`, `nodemon ^3.1.0`. Manifest scripts are `start`, `dev`, `build` (a no-op message; no compile step), `test`, and `seed:practice`.

Backend security and platform middleware visible in `app.js` includes Helmet, CORS, compression, rate limiting, JSON/url-encoded parsing, Morgan, request IDs, and a final centralized error handler. Authentication uses JWT plus bcryptjs; Google OAuth is implemented in auth routes/controllers. RBAC is implemented in middleware.

## Frontend

**Application/runtime:** React 18 SPA, Vite 5, React Router 6, Tailwind CSS 3.

| Dependency | Declared version | Use |
|---|---:|---|
| `@react-three/drei` | `9.122.0` | Three.js React helpers. |
| `@react-three/fiber` | `8.18.0` | Three.js React renderer. |
| `@tanstack/react-query` | `^5.100.5` | Query client/cache and provider. |
| `axios` | `^1.6.8` | API clients and interceptors. |
| `clsx` | `^2.1.0` | Conditional class names. |
| `framer-motion` | `^11.1.3` | Motion and reduced-motion configuration. |
| `lucide-react` | `^0.364.0` | Icon set. |
| `react` / `react-dom` | `^18.3.1` | UI and browser renderer. |
| `react-dropzone` | `^14.2.3` | File selection/upload UI. |
| `react-hook-form` | `^7.51.2` | Form handling. |
| `react-hot-toast` | `^2.4.1` | Toast notifications. |
| `react-icons` | `^5.6.0` | Additional icons. |
| `react-markdown` | `^9.0.1` | Markdown rendering. |
| `react-router-dom` | `^6.22.3` | SPA routing and navigation. |
| `recharts` | `^2.12.3` | Dashboard/readiness charts. |
| `socket.io-client` | `^4.8.3` | Realtime interview connection. |
| `three` | `0.170.0` | 3D visuals. |
| `zustand` | `^4.5.2` | Persisted auth state store. |

Frontend development dependencies: React Testing Library (`@testing-library/jest-dom ^6.9.1`, `@testing-library/react ^15.0.7`, `@testing-library/user-event ^14.6.13`), `@vitejs/plugin-react ^4.3.0`, `autoprefixer ^10.4.19`, `eslint ^8.57.0`, `eslint-plugin-react ^7.34.1`, `eslint-plugin-react-hooks ^4.6.0`, `jsdom ^24.1.3`, `postcss ^8.4.38`, `tailwindcss ^3.4.3`, `vite ^5.2.8`, and `vitest ^1.6.1`.

The app bootstrap combines React Context providers, a TanStack Query client, React Router, Framer Motion and toast UI. Candidate and admin network clients are distinct Axios instances with separate localStorage tokens and refresh behavior. Styling combines Tailwind classes with custom CSS tokens and a class-based dark theme.

## Root tooling and app configuration

- Root dependency: `concurrently ^10.0.3`; scripts run both dev servers, install each app, start backend, and coordinate dev processes.
- Vite config: React plugin, alias `@` to `/src`, Vitest/jsdom setup, port 5173 and `/api` proxy to port 5000.
- Tailwind config: class dark mode, custom brand/surface/ink colors, typography variables, shadows and fade animation.
- PostCSS: Tailwind CSS and Autoprefixer.
- ESLint: React and React Hooks recommended rules; several rules intentionally disabled in current config.
- Vercel config: SPA fallback rewrite to `/index.html`.
- Environment templates: `backend/.env.example`, `frontend/.env.example`.

## External systems and runtime dependencies

- **MongoDB:** required for application persistence; Mongoose connection and readiness checks are in `backend/src/config/db.js`.
- **Groq:** chat completions for question generation/evaluation and AI-assisted flows; `GROQ_MODEL` and `AI_TIMEOUT_MS` configure the client.
- **OpenAI:** optional embeddings for resume/job-description retrieval (RAG); no OpenAI chat dependency is evidenced in this stack.
- **Cloudinary:** resume/avatar document storage; credentials are read from backend environment.
- **Redis:** optional/configurable client; `REDIS_ENABLED` and `REDIS_REQUIRED` affect startup/readiness semantics.
- **Google OAuth:** optional identity provider configuration.
- **Socket.IO:** requires a long-running backend host and WebSocket support for live interview functions.

## Test and deployment tooling

- Backend: Jest. Frontend: Vitest + jsdom + React Testing Library. Frontend lint: ESLint. Frontend bundle: Vite.
- Deployment guidance documents separate Vercel frontend and always-on Express/Socket.IO backend, MongoDB Atlas, Cloudinary, Groq/OpenAI and optional managed Redis. No Docker/Kubernetes/IaC files were identified in the tracked top-level project inventory.

## Evidence notes

Versions above are manifest-declared semver ranges (or exact pins), not a newly resolved package audit. The repo also contains lockfiles. `ioredis` and `pg` are present in the backend manifest but source scans did not find imports; confirm with a dedicated dependency-usage audit before treating them as required. No runtime compatibility test or vulnerability scan was performed for this architecture inventory.
